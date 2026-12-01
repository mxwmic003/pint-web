-- What the web browser tests need on the TEST project, on top of pint-scraper's seed (pretend pubs, practice prices,
-- test accounts A, B and OWNER). Runs after pint-scraper's reset.sql has cleared the test accounts' activity.
-- Refuses to run on a database with real pubs (i.e. the live project).
-- Variables: a_email (test account A).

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

-- The market's bots post buy and sell prices (live does this every few minutes; the test project has no scheduled
-- jobs), so "best price" trades have someone to trade with. Their prices last an hour.
select public.sim_refresh_bots();
