#![no_std]
//! Askıda / Pendiente: ülkeler arası askıda yemek havuzu.
//!
//! Akış: donate (askıya bırak) -> reserve (askıdan al, QR) -> redeem (kasada öde).
//! Süresi dolan kuponun parası release_expired ile havuza döner.
//! Zincire isim, telefon gibi hiçbir kişisel bilgi yazılmaz.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Bytes,
    BytesN, Env, Symbol,
};

#[cfg(test)]
mod test;

const DAY_SECONDS: u64 = 86_400;
/// QR kodunun geçerlilik süresi: 30 dakika.
const VOUCHER_SECONDS: u64 = 30 * 60;

// Kayıtların zincirde kalma süresi (ledger sayısı, 1 ledger ~5 saniye).
const DAY_LEDGERS: u32 = 17_280;
const KEEP: u32 = 60 * DAY_LEDGERS;
const RENEW_BELOW: u32 = 30 * DAY_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotPartner = 1,
    UnknownCity = 2,
    InvalidAmount = 3,
    InviteExists = 4,
    InviteInvalid = 5,
    AlreadyRegistered = 6,
    NotRegistered = 7,
    UnknownMerchant = 8,
    MerchantPaused = 9,
    NotMerchantPartner = 10,
    OverMealCap = 11,
    AlreadyUsedToday = 12,
    MerchantDailyCap = 13,
    PoolEmpty = 14,
    UnknownVoucher = 15,
    WrongMerchant = 16,
    VoucherNotOpen = 17,
    VoucherExpired = 18,
    VoucherNotExpired = 19,
    WrongSecret = 20,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Merchant {
    pub partner: Address,
    pub city: Symbol,
    pub daily_cap: i128,
    pub paused: bool,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Open,
    Redeemed,
    Released,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Voucher {
    pub beneficiary: Address,
    pub merchant: Address,
    pub amount: i128,
    /// Tutarın şehir havuzundan gelen kısmı; kalanı genel havuzdandır.
    pub from_city: i128,
    pub city: Symbol,
    pub day: u64,
    pub expires_at: u64,
    /// QR içindeki gizli şifrenin sha256 hash'i.
    pub secret_hash: BytesN<32>,
    pub status: Status,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Admin,
    Usdc,
    NextVoucher,
    /// Genel havuz: "en çok nerede gerekiyorsa".
    GeneralPool,
    CityPool(Symbol),
    /// Şehirdeki bir öğünün üst sınırı (USDC).
    MealCap(Symbol),
    Partner(Address),
    /// Davet kodunun hash'i -> kullanılabilir mi?
    Invite(BytesN<32>),
    /// Kayıtlı kişi -> en son aldığı kuponun numarası (0: henüz yok).
    Member(Address),
    Merchant(Address),
    Voucher(u64),
    /// (esnaf, gün) -> o gün ayrılan toplam; günlük sınır buna bakar.
    DayReserved(Address, u64),
    /// (esnaf, gün) -> o gün ödenen toplam; kasa ekranında görünür.
    DayPaid(Address, u64),
}

// Olaylar: bağışçı bildirimi ve canlı akış bunlardan beslenir.

#[contractevent]
pub struct Donated {
    #[topic]
    pub city: Option<Symbol>,
    pub amount: i128,
}

#[contractevent]
pub struct MealReserved {
    #[topic]
    pub city: Symbol,
    pub amount: i128,
}

#[contractevent]
pub struct MealEaten {
    #[topic]
    pub city: Symbol,
    pub amount: i128,
}

#[contractevent]
pub struct MealReleased {
    #[topic]
    pub city: Symbol,
    pub amount: i128,
}

#[contract]
pub struct Askida;

#[contractimpl]
impl Askida {
    pub fn __constructor(env: Env, admin: Address, usdc: Address) {
        let s = env.storage().instance();
        s.set(&Key::Admin, &admin);
        s.set(&Key::Usdc, &usdc);
        s.set(&Key::NextVoucher, &1u64);
    }

    // ---------- Yönetim ----------

    pub fn add_partner(env: Env, partner: Address) {
        admin(&env).require_auth();
        put(&env, &Key::Partner(partner), &true);
    }

    /// Şehri açar ya da öğün üst sınırını değiştirir.
    pub fn set_city(env: Env, city: Symbol, meal_cap: i128) -> Result<(), Error> {
        admin(&env).require_auth();
        positive(meal_cap)?;
        put(&env, &Key::MealCap(city), &meal_cap);
        Ok(())
    }

    // ---------- Ortak kurum ----------

    /// Yalnızca kodun hash'i yazılır. Kod tahmin edilemesin diye uzun ve rastgele olmalı.
    pub fn add_invite(env: Env, partner: Address, code_hash: BytesN<32>) -> Result<(), Error> {
        require_partner(&env, &partner)?;
        let key = Key::Invite(code_hash);
        if env.storage().persistent().has(&key) {
            return Err(Error::InviteExists);
        }
        put(&env, &key, &true);
        Ok(())
    }

    pub fn approve_merchant(
        env: Env,
        partner: Address,
        merchant: Address,
        city: Symbol,
        daily_cap: i128,
    ) -> Result<(), Error> {
        require_partner(&env, &partner)?;
        positive(daily_cap)?;
        meal_cap(&env, &city)?;
        let key = Key::Merchant(merchant);
        // Başka kurumun esnafı devralınamaz.
        if let Some(old) = get::<Merchant>(&env, &key) {
            if old.partner != partner {
                return Err(Error::NotMerchantPartner);
            }
        }
        put(&env, &key, &Merchant { partner, city, daily_cap, paused: false });
        Ok(())
    }

    /// Esnafı durdurur veya yeniden açar. Onaylayan kurum ya da admin çağırabilir.
    pub fn pause_merchant(
        env: Env,
        caller: Address,
        merchant: Address,
        paused: bool,
    ) -> Result<(), Error> {
        caller.require_auth();
        let mut m = load_merchant(&env, &merchant)?;
        if caller != m.partner && caller != admin(&env) {
            return Err(Error::NotMerchantPartner);
        }
        m.paused = paused;
        put(&env, &Key::Merchant(merchant), &m);
        Ok(())
    }

    // ---------- Askıya bırak ----------

    /// city = None: "en çok nerede gerekiyorsa".
    pub fn donate(
        env: Env,
        donor: Address,
        amount: i128,
        city: Option<Symbol>,
    ) -> Result<(), Error> {
        donor.require_auth();
        positive(amount)?;
        let key = match &city {
            Some(c) => {
                meal_cap(&env, c)?;
                Key::CityPool(c.clone())
            }
            None => Key::GeneralPool,
        };
        usdc(&env).transfer(&donor, env.current_contract_address(), &amount);
        add(&env, &key, amount);
        Donated { city, amount }.publish(&env);
        Ok(())
    }

    // ---------- Askıdan al ----------

    /// Davet kodu bir kez kullanılır.
    pub fn register(env: Env, beneficiary: Address, code: Bytes) -> Result<(), Error> {
        beneficiary.require_auth();
        let member = Key::Member(beneficiary);
        if env.storage().persistent().has(&member) {
            return Err(Error::AlreadyRegistered);
        }
        let invite = Key::Invite(env.crypto().sha256(&code).to_bytes());
        if !get::<bool>(&env, &invite).unwrap_or(false) {
            return Err(Error::InviteInvalid);
        }
        put(&env, &invite, &false);
        put(&env, &member, &0u64);
        Ok(())
    }

    /// Öğünün parasını ayırır ve kupon numarası döner.
    pub fn reserve(
        env: Env,
        beneficiary: Address,
        merchant: Address,
        amount: i128,
        secret_hash: BytesN<32>,
    ) -> Result<u64, Error> {
        beneficiary.require_auth();
        let member = Key::Member(beneficiary.clone());
        let last: u64 = get(&env, &member).ok_or(Error::NotRegistered)?;
        let m = load_merchant(&env, &merchant)?;
        if m.paused {
            return Err(Error::MerchantPaused);
        }
        positive(amount)?;
        if amount > meal_cap(&env, &m.city)? {
            return Err(Error::OverMealCap);
        }

        // Günde 1 öğün. Süresi dolmuş kupon hakkı yakmaz, önce havuza döner.
        let now = env.ledger().timestamp();
        let day = now / DAY_SECONDS;
        if let Some(v) = get::<Voucher>(&env, &Key::Voucher(last)) {
            if v.status == Status::Open && now >= v.expires_at {
                release(&env, last, v);
            } else if v.status == Status::Open || (v.status == Status::Redeemed && v.day >= day) {
                return Err(Error::AlreadyUsedToday);
            }
        }

        let reserved = Key::DayReserved(merchant.clone(), day);
        if day_total(&env, &reserved) + amount > m.daily_cap {
            return Err(Error::MerchantDailyCap);
        }

        // Önce şehrin havuzu, yetmezse genel havuz.
        let city_key = Key::CityPool(m.city.clone());
        let in_city: i128 = get(&env, &city_key).unwrap_or(0);
        let in_general: i128 = get(&env, &Key::GeneralPool).unwrap_or(0);
        if in_city + in_general < amount {
            return Err(Error::PoolEmpty);
        }
        let from_city = amount.min(in_city);
        add(&env, &city_key, -from_city);
        add(&env, &Key::GeneralPool, from_city - amount);
        day_add(&env, &reserved, amount);

        let s = env.storage().instance();
        let id: u64 = s.get(&Key::NextVoucher).unwrap();
        s.set(&Key::NextVoucher, &(id + 1));
        put(&env, &member, &id);
        put(
            &env,
            &Key::Voucher(id),
            &Voucher {
                beneficiary,
                merchant,
                amount,
                from_city,
                city: m.city.clone(),
                day,
                expires_at: now + VOUCHER_SECONDS,
                secret_hash,
                status: Status::Open,
            },
        );
        MealReserved { city: m.city, amount }.publish(&env);
        Ok(id)
    }

    // ---------- Kasa ----------

    /// Esnaf QR'ı okutur; `secret` yalnızca QR'ın içindedir.
    pub fn redeem(
        env: Env,
        merchant: Address,
        voucher_id: u64,
        secret: BytesN<32>,
    ) -> Result<i128, Error> {
        merchant.require_auth();
        let mut v = load_voucher(&env, voucher_id)?;
        if v.merchant != merchant {
            return Err(Error::WrongMerchant);
        }
        if v.status != Status::Open {
            return Err(Error::VoucherNotOpen);
        }
        let now = env.ledger().timestamp();
        if now >= v.expires_at {
            return Err(Error::VoucherExpired);
        }
        if load_merchant(&env, &merchant)?.paused {
            return Err(Error::MerchantPaused);
        }
        if env.crypto().sha256(&secret.into()).to_bytes() != v.secret_hash {
            return Err(Error::WrongSecret);
        }

        v.status = Status::Redeemed;
        put(&env, &Key::Voucher(voucher_id), &v);
        day_add(&env, &Key::DayPaid(merchant.clone(), now / DAY_SECONDS), v.amount);
        usdc(&env).transfer(&env.current_contract_address(), &merchant, &v.amount);
        MealEaten { city: v.city, amount: v.amount }.publish(&env);
        Ok(v.amount)
    }

    /// Süresi dolan kuponun parasını havuza döndürür. Herkes çağırabilir.
    pub fn release_expired(env: Env, voucher_id: u64) -> Result<(), Error> {
        let v = load_voucher(&env, voucher_id)?;
        if v.status != Status::Open {
            return Err(Error::VoucherNotOpen);
        }
        if env.ledger().timestamp() < v.expires_at {
            return Err(Error::VoucherNotExpired);
        }
        release(&env, voucher_id, v);
        Ok(())
    }

    // ---------- Okuma ----------

    /// city = None: genel havuz.
    pub fn pool(env: Env, city: Option<Symbol>) -> i128 {
        let key = city.map_or(Key::GeneralPool, Key::CityPool);
        get(&env, &key).unwrap_or(0)
    }

    pub fn city_meal_cap(env: Env, city: Symbol) -> Result<i128, Error> {
        meal_cap(&env, &city)
    }

    /// Kişi şu anda yeni bir öğün alabilir mi?
    pub fn can_eat(env: Env, beneficiary: Address) -> bool {
        let Some(last) = get::<u64>(&env, &Key::Member(beneficiary)) else {
            return false;
        };
        let now = env.ledger().timestamp();
        match get::<Voucher>(&env, &Key::Voucher(last)) {
            None => true,
            Some(v) => match v.status {
                Status::Open => now >= v.expires_at,
                Status::Redeemed => v.day < now / DAY_SECONDS,
                Status::Released => true,
            },
        }
    }

    pub fn merchant(env: Env, merchant: Address) -> Result<Merchant, Error> {
        load_merchant(&env, &merchant)
    }

    pub fn merchant_paid_today(env: Env, merchant: Address) -> i128 {
        let day = env.ledger().timestamp() / DAY_SECONDS;
        day_total(&env, &Key::DayPaid(merchant, day))
    }

    pub fn voucher(env: Env, voucher_id: u64) -> Result<Voucher, Error> {
        load_voucher(&env, voucher_id)
    }
}

// ---------- Yardımcılar ----------

fn get<T: soroban_sdk::TryFromVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key) -> Option<T> {
    env.storage().persistent().get(key)
}

/// Kalıcı kaydı yazar; kaydın ve kontratın ömrünü uzatır.
fn put<T: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &T) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, RENEW_BELOW, KEEP);
    env.storage().instance().extend_ttl(RENEW_BELOW, KEEP);
}

fn add(env: &Env, key: &Key, delta: i128) {
    let old: i128 = get(env, key).unwrap_or(0);
    put(env, key, &(old + delta));
}

// Günlük toplamlar geçici kayıttır; iki gün sonra kendiliğinden silinir.
fn day_total(env: &Env, key: &Key) -> i128 {
    env.storage().temporary().get(key).unwrap_or(0)
}

fn day_add(env: &Env, key: &Key, delta: i128) {
    let total = (day_total(env, key) + delta).max(0);
    env.storage().temporary().set(key, &total);
    env.storage().temporary().extend_ttl(key, 2 * DAY_LEDGERS, 2 * DAY_LEDGERS);
}

fn release(env: &Env, id: u64, mut v: Voucher) {
    v.status = Status::Released;
    put(env, &Key::Voucher(id), &v);
    add(env, &Key::CityPool(v.city.clone()), v.from_city);
    add(env, &Key::GeneralPool, v.amount - v.from_city);
    day_add(env, &Key::DayReserved(v.merchant, v.day), -v.amount);
    MealReleased { city: v.city, amount: v.amount }.publish(env);
}

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&Key::Admin).unwrap()
}

fn usdc(env: &Env) -> token::TokenClient<'_> {
    let address: Address = env.storage().instance().get(&Key::Usdc).unwrap();
    token::TokenClient::new(env, &address)
}

fn require_partner(env: &Env, partner: &Address) -> Result<(), Error> {
    partner.require_auth();
    if get::<bool>(env, &Key::Partner(partner.clone())).unwrap_or(false) {
        Ok(())
    } else {
        Err(Error::NotPartner)
    }
}

fn positive(amount: i128) -> Result<(), Error> {
    if amount > 0 { Ok(()) } else { Err(Error::InvalidAmount) }
}

fn meal_cap(env: &Env, city: &Symbol) -> Result<i128, Error> {
    get(env, &Key::MealCap(city.clone())).ok_or(Error::UnknownCity)
}

fn load_merchant(env: &Env, merchant: &Address) -> Result<Merchant, Error> {
    get(env, &Key::Merchant(merchant.clone())).ok_or(Error::UnknownMerchant)
}

fn load_voucher(env: &Env, id: u64) -> Result<Voucher, Error> {
    get(env, &Key::Voucher(id)).ok_or(Error::UnknownVoucher)
}
