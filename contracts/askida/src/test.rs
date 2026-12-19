extern crate std;

use super::*;
use soroban_sdk::{
    symbol_short,
    testutils::{Address as _, Events as _, Ledger as _},
    token::StellarAssetClient,
};

const USDC: i128 = 10_000_000; // 1 USDC, 7 ondalık

struct T {
    env: Env,
    c: AskidaClient<'static>,
    usdc: token::TokenClient<'static>,
    admin: Address,
    partner: Address,
    merchant: Address,
    donor: Address,
    student: Address,
}

fn ist() -> Symbol {
    symbol_short!("istanbul")
}
fn scl() -> Symbol {
    symbol_short!("santiago")
}

/// İki şehir, bir kurum, bir esnaf (günlük sınır 10 USDC), bir kayıtlı öğrenci. Havuz boş.
fn setup() -> T {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(20_000 * DAY_SECONDS + 12 * 3600);
    let [admin, partner, merchant, donor, student] =
        core::array::from_fn(|_| Address::generate(&env));
    let sac = env.register_stellar_asset_contract_v2(admin.clone()).address();
    StellarAssetClient::new(&env, &sac).mint(&donor, &(1000 * USDC));
    let id = env.register(Askida, (admin.clone(), sac.clone()));
    let c = AskidaClient::new(&env, &id);
    c.set_city(&ist(), &(5 * USDC));
    c.set_city(&scl(), &(8 * USDC));
    c.add_partner(&partner);
    c.approve_merchant(&partner, &merchant, &ist(), &(10 * USDC));
    let usdc = token::TokenClient::new(&env, &sac);
    let t = T { env, c, usdc, admin, partner, merchant, donor, student };
    t.join(&t.student, "kod-1");
    t
}

impl T {
    fn code(&self, s: &str) -> Bytes {
        Bytes::from_slice(&self.env, s.as_bytes())
    }
    fn hash(&self, b: &Bytes) -> BytesN<32> {
        self.env.crypto().sha256(b).to_bytes()
    }
    fn join(&self, who: &Address, code: &str) {
        self.c.add_invite(&self.partner, &self.hash(&self.code(code)));
        self.c.register(who, &self.code(code));
    }
    fn secret(&self) -> BytesN<32> {
        BytesN::from_array(&self.env, &[7; 32])
    }
    fn secret_hash(&self) -> BytesN<32> {
        self.hash(&self.secret().into())
    }
    fn reserve(&self, who: &Address, usdc: i128) -> u64 {
        self.c.reserve(who, &self.merchant, &(usdc * USDC), &self.secret_hash())
    }
    fn reserve_err(&self, who: &Address, usdc: i128) -> Error {
        self.c
            .try_reserve(who, &self.merchant, &(usdc * USDC), &self.secret_hash())
            .unwrap_err()
            .unwrap()
    }
    fn redeem(&self, id: u64) -> i128 {
        self.c.redeem(&self.merchant, &id, &self.secret())
    }
    fn redeem_err(&self, id: u64) -> Error {
        self.c.try_redeem(&self.merchant, &id, &self.secret()).unwrap_err().unwrap()
    }
    fn pass(&self, seconds: u64) {
        let now = self.env.ledger().timestamp();
        self.env.ledger().set_timestamp(now + seconds);
    }
    /// Kontratın kasası her zaman havuzlar + açık kuponlar kadar olmalı.
    fn check_balance(&self, open: i128) {
        let pools = self.c.pool(&None) + self.c.pool(&Some(ist())) + self.c.pool(&Some(scl()));
        assert_eq!(self.usdc.balance(&self.c.address), pools + open);
    }
}

#[test]
fn full_flow_pays_merchant() {
    let t = setup();
    t.c.donate(&t.donor, &(20 * USDC), &Some(ist()));
    assert!(t.c.can_eat(&t.student));
    let id = t.reserve(&t.student, 4);
    assert_eq!(t.c.pool(&Some(ist())), 16 * USDC);
    t.check_balance(4 * USDC);
    assert!(!t.c.can_eat(&t.student));

    assert_eq!(t.redeem(id), 4 * USDC);
    assert_eq!(t.usdc.balance(&t.merchant), 4 * USDC);
    assert_eq!(t.c.merchant_paid_today(&t.merchant), 4 * USDC);
    assert_eq!(t.c.voucher(&id).status, Status::Redeemed);
    t.check_balance(0);
}

#[test]
fn voucher_cannot_be_used_twice() {
    let t = setup();
    t.c.donate(&t.donor, &(20 * USDC), &None);
    let id = t.reserve(&t.student, 4);
    t.redeem(id);
    assert_eq!(t.redeem_err(id), Error::VoucherNotOpen);
}

#[test]
fn one_meal_per_day() {
    let t = setup();
    t.c.donate(&t.donor, &(20 * USDC), &None);
    let id = t.reserve(&t.student, 4);
    assert_eq!(t.reserve_err(&t.student, 1), Error::AlreadyUsedToday);
    t.redeem(id);
    assert_eq!(t.reserve_err(&t.student, 1), Error::AlreadyUsedToday);
    t.pass(DAY_SECONDS);
    assert!(t.c.can_eat(&t.student));
    t.reserve(&t.student, 4);
}

#[test]
fn expired_voucher_returns_money_and_right() {
    let t = setup();
    t.c.donate(&t.donor, &(3 * USDC), &Some(ist()));
    t.c.donate(&t.donor, &(3 * USDC), &None);
    let id = t.reserve(&t.student, 4); // 3 şehirden, 1 genelden
    assert_eq!((t.c.pool(&Some(ist())), t.c.pool(&None)), (0, 2 * USDC));
    assert_eq!(
        t.c.try_release_expired(&id).unwrap_err().unwrap(),
        Error::VoucherNotExpired
    );

    t.pass(VOUCHER_SECONDS);
    assert_eq!(t.redeem_err(id), Error::VoucherExpired);
    t.c.release_expired(&id);
    assert_eq!((t.c.pool(&Some(ist())), t.c.pool(&None)), (3 * USDC, 3 * USDC));
    assert_eq!(t.redeem_err(id), Error::VoucherNotOpen);
    assert_eq!(t.c.try_release_expired(&id).unwrap_err().unwrap(), Error::VoucherNotOpen);
    t.check_balance(0);
    t.reserve(&t.student, 4);
}

#[test]
fn reserve_releases_own_expired_voucher() {
    let t = setup();
    t.c.donate(&t.donor, &(4 * USDC), &Some(ist()));
    let old = t.reserve(&t.student, 4);
    t.pass(VOUCHER_SECONDS);
    t.reserve(&t.student, 4);
    assert_eq!(t.c.voucher(&old).status, Status::Released);
    t.check_balance(4 * USDC);
}

#[test]
fn wrong_merchant_or_secret_is_rejected() {
    let t = setup();
    t.c.donate(&t.donor, &(20 * USDC), &None);
    let other = Address::generate(&t.env);
    t.c.approve_merchant(&t.partner, &other, &ist(), &(10 * USDC));
    let id = t.reserve(&t.student, 4);
    assert_eq!(
        t.c.try_redeem(&other, &id, &t.secret()).unwrap_err().unwrap(),
        Error::WrongMerchant
    );
    let bad = BytesN::from_array(&t.env, &[8; 32]);
    assert_eq!(
        t.c.try_redeem(&t.merchant, &id, &bad).unwrap_err().unwrap(),
        Error::WrongSecret
    );
}

#[test]
fn paused_merchant_is_blocked() {
    let t = setup();
    t.c.donate(&t.donor, &(20 * USDC), &None);
    let id = t.reserve(&t.student, 4);
    t.c.pause_merchant(&t.partner, &t.merchant, &true);
    assert_eq!(t.redeem_err(id), Error::MerchantPaused);
    let s2 = Address::generate(&t.env);
    t.join(&s2, "kod-2");
    assert_eq!(t.reserve_err(&s2, 1), Error::MerchantPaused);
    t.c.pause_merchant(&t.admin, &t.merchant, &false);
    t.redeem(id);
    assert_eq!(
        t.c.try_pause_merchant(&t.donor, &t.merchant, &true).unwrap_err().unwrap(),
        Error::NotMerchantPartner
    );
}

#[test]
fn merchant_daily_cap() {
    let t = setup();
    t.c.donate(&t.donor, &(50 * USDC), &None);
    let (s2, s3) = (Address::generate(&t.env), Address::generate(&t.env));
    t.join(&s2, "kod-2");
    t.join(&s3, "kod-3");
    t.reserve(&t.student, 5);
    let id = t.reserve(&s2, 5);
    assert_eq!(t.reserve_err(&s3, 1), Error::MerchantDailyCap);
    // Kullanılmayan kupon sınırda yer açar.
    t.pass(VOUCHER_SECONDS);
    t.c.release_expired(&id);
    t.reserve(&s3, 5);
}

#[test]
fn empty_pool_and_meal_cap() {
    let t = setup();
    assert_eq!(t.reserve_err(&t.student, 1), Error::PoolEmpty);
    // Başka şehrin parası kullanılamaz.
    t.c.donate(&t.donor, &(20 * USDC), &Some(scl()));
    assert_eq!(t.reserve_err(&t.student, 1), Error::PoolEmpty);
    assert_eq!(t.reserve_err(&t.student, 6), Error::OverMealCap);
    assert_eq!(t.reserve_err(&t.student, 0), Error::InvalidAmount);
    assert_eq!(t.reserve_err(&t.student, -1), Error::InvalidAmount);
}

#[test]
fn invite_works_once() {
    let t = setup();
    let s2 = Address::generate(&t.env);
    let reg = |who: &Address, c: &str| t.c.try_register(who, &t.code(c)).unwrap_err().unwrap();
    assert_eq!(reg(&s2, "kod-1"), Error::InviteInvalid); // kullanılmış
    assert_eq!(reg(&s2, "yok"), Error::InviteInvalid);
    assert_eq!(t.reserve_err(&s2, 1), Error::NotRegistered);
    let h = t.hash(&t.code("kod-1"));
    assert_eq!(
        t.c.try_add_invite(&t.partner, &h).unwrap_err().unwrap(),
        Error::InviteExists
    );
    assert_eq!(reg(&t.student, "kod-1"), Error::AlreadyRegistered);
}

#[test]
fn only_partner_invites_and_approves() {
    let t = setup();
    let x = Address::generate(&t.env);
    assert_eq!(
        t.c.try_add_invite(&x, &t.secret_hash()).unwrap_err().unwrap(),
        Error::NotPartner
    );
    assert_eq!(
        t.c.try_approve_merchant(&x, &t.merchant, &ist(), &USDC).unwrap_err().unwrap(),
        Error::NotPartner
    );
    t.c.add_partner(&x);
    assert_eq!(
        t.c.try_approve_merchant(&x, &t.merchant, &ist(), &USDC).unwrap_err().unwrap(),
        Error::NotMerchantPartner
    );
    assert_eq!(
        t.c.try_donate(&t.donor, &USDC, &Some(symbol_short!("ankara"))).unwrap_err().unwrap(),
        Error::UnknownCity
    );
}

#[test]
fn signatures_are_required() {
    let t = setup();
    t.c.donate(&t.donor, &(20 * USDC), &None);
    let id = t.reserve(&t.student, 4);
    t.env.set_auths(&[]); // artık kimse imzalamıyor
    let x = Address::generate(&t.env);
    assert!(t.c.try_add_partner(&x).is_err());
    assert!(t.c.try_set_city(&ist(), &USDC).is_err());
    assert!(t.c.try_add_invite(&t.partner, &t.secret_hash()).is_err());
    assert!(t.c.try_approve_merchant(&t.partner, &x, &ist(), &USDC).is_err());
    assert!(t.c.try_pause_merchant(&t.partner, &t.merchant, &true).is_err());
    assert!(t.c.try_donate(&t.donor, &USDC, &None).is_err());
    assert!(t.c.try_register(&x, &t.code("kod-1")).is_err());
    assert!(t.c.try_redeem(&t.merchant, &id, &t.secret()).is_err());
    let r = t.c.try_reserve(&t.student, &t.merchant, &USDC, &t.secret_hash());
    assert!(r.is_err());
}

#[test]
fn redeem_publishes_event() {
    let t = setup();
    t.c.donate(&t.donor, &(20 * USDC), &None);
    let id = t.reserve(&t.student, 4);
    t.redeem(id);
    let ours = t.env.events().all().filter_by_contract(&t.c.address);
    assert_eq!(ours.events().len(), 1);
}
