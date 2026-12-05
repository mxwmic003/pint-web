-- What the web browser tests need on the TEST project, on top of pint-scraper's seed (pretend pubs, practice prices,
-- test accounts A, B and OWNER). Runs after pint-scraper's reset.sql has cleared the test accounts' activity.
-- Refuses to run on a database with real pubs (i.e. the live project).
-- Variables: a_email (test account A), o_email (test account OWNER, the QC hub's test admin).

do $$
begin
  if (select count(*) from public.pubs where name not like '% (test)') > 0 then
    raise exception 'This database has real pubs in it: the web test seed only runs on the test project';
  end if;
end $$;

-- Two pints in A's Wallet (one ready, one already redeemed), at The Lamplighter (test), the pub with an owner
insert into public.vouchers (user_id, pub_id, drink_name, quantity, unit_price, normal_price, status, deal_label, redeemed_at)
select u.id, p.id, v.drink_name, v.quantity, v.unit_price, v.normal_price, v.status, v.deal_label, v.redeemed_at
  from auth.users u
  cross join public.pubs p
  cross join (values ('Guinness', 2, 5.50, 6.00, 'active', 'Web test deal', null::timestamptz),
                     ('London Pride', 1, 5.00, 5.00, 'redeemed', null, now() - interval '2 days'))
             as v(drink_name, quantity, unit_price, normal_price, status, deal_label, redeemed_at)
 where u.email = :'a_email' and p.name = 'The Lamplighter (test)';

-- A market news story to cheer and comment on (the newest, so it's first in the news list)
delete from public.sim_events where headline like 'Web test:%';
insert into public.sim_events (drink_name, headline, effect, starts_at, ends_at, category)
values ('Guinness', 'Web test: a quiet week for stout', 0, now(), now() + interval '1 day', 'demand');

-- Price Scout: The Scout's Rest's price is 20 days old, so "Still £5.50?" shows (the rewards test confirms it, which
-- makes it up to date; pint-scraper's reset does the same on its rewards branch)
update public.drinks set price = 5.50, price_checked_at = now() - interval '20 days'
 where pub_id = (select id from public.pubs where name = 'The Scout''s Rest (test)');

-- The QC hub's admin (25a): test account OWNER. A and B stay ordinary drinkers.
insert into public.admins (user_id) select id from auth.users where email = :'o_email' on conflict do nothing;
-- Pubs a QC test hid come back
update public.pubs set removed_at = null, removed_reason = null where name like '% (test)' and removed_at is not null;

-- The market's bots post buy and sell prices (live does this every few minutes; the test project has no scheduled
-- jobs), so "best price" trades have someone to trade with. Their prices last an hour.
select public.sim_refresh_bots();
