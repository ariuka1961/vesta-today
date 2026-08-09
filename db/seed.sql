truncate waitlist_entries, appointments, clients, time_blocks, preparers, sites restart identity cascade;
  
insert into sites (name, borough) values
    ('Bushwick', 'Brooklyn'),
    ('Sunset Park', 'Brooklyn');

insert into preparers (name, certification) values
    ('Kwame A.', 'advanced'),   -- 1
    ('Thasmia R.', 'caa'),      -- 2
    ('Marcus B.', 'basic'),     -- 3 
    ('Amara O.', 'advanced'),   -- 4
    ('Rosa B.', 'basic'),       -- 5 (Sunset Park)
    ('Denise C.', 'advanced');  -- 6 (Sunset Park)

-- Bushwick, Sat Feb 7: capacity 3 per block, 1 CAA seat (Thasmia on shift)
-- block ids 1-12
insert into time_blocks (site_id, date, start_time, end_time, derived_capacity, caa_capacity)
select 1, date '2026-02-07', t::time, (t + interval '30 minutes')::time, 3, 1
from generate_series(timestamp '2026-02-07 09:00', timestamp '2026-02-07 14:30', interval '30 minutes') as t;

-- Bushwick, Sun Feb 8: capacity 2, 1 CAA seat
-- block ids 13-20
insert into time_blocks (site_id, date, start_time, end_time, derived_capacity, caa_capacity)
select 1, date '2026-02-08', t::time, (t + interval '30 minutes')::time, 2, 1
from generate_series(timestamp '2026-02-08 10:00', timestamp '2026-02-08 13:30', interval '30 minutes') as t;

-- Sunset Park, Sat Feb 7: capacity 2, NO CAA on shift (caa_capacity 0)
-- block ids 21-28
insert into time_blocks (site_id, date, start_time, end_time, derived_capacity, caa_capacity)
select 2, date '2026-02-07', t::time, (t + interval '30 minutes')::time, 2, 0
from generate_series(timestamp '2026-02-07 09:00', timestamp '2026-02-07 12:30', interval '30 minutes') as t;

-- coordinator shut the last Sunset Park block by typed override
update time_blocks set manual_override = 0
    where site_id = 2 and date = '2026-02-07' and start_time = '12:00';

insert into clients (full_name, phone, language, is_returning) values
    ('Rosa Delgado',         '718-555-0101', 'Spanish',        true),   -- 1
    ('Ahmed Farouk',         '718-555-0102', 'Arabic',         false),  -- 2
    ('Wei Chen',             '718-555-0103', 'Mandarin',       true),   -- 3
    ('Jean-Baptiste Pierre', '718-555-0104', 'Haitian Creole', false),  -- 4
    ('María González',       '718-555-0105', 'Spanish',        true),   -- 5
    ('Dmitri Volkov',        '718-555-0106', 'Russian',        false),  -- 6
    ('Fatima Al-Sayed',      '718-555-0107', 'Arabic',         true),   -- 7
    ('Li Na',                '718-555-0108', 'Mandarin',       false),  -- 8
    ('Carmen Reyes',         '718-555-0109', 'Spanish',        false),  -- 9
    ('Samuel Osei',          '718-555-0110', 'English',        true),   -- 10
    ('Anh Nguyen',           '718-555-0111', 'Vietnamese',     false),  -- 11
    ('Yusuf Diallo',         '718-555-0112', 'French',         false),  -- 12
    ('Elena Petrova',        '718-555-0113', 'Russian',        true),   -- 13
    ('Marc Toussaint',       '718-555-0114', 'Haitian Creole', true),   -- 14
    ('Sofia Ramírez',        '718-555-0115', 'Spanish',        false),  -- 15
    ('David Kim',            '718-555-0116', 'Korean',         false),  -- 16
    ('Ana Ruiz',             '718-555-0117', 'Spanish',        false),  -- 17 (waitlist)
    ('Kofi Boateng',         '718-555-0118', 'English',        true),   -- 18 (waitlist)
    ('Nadia Haddad',         '718-555-0119', 'Arabic',         false),  -- 19 (waitlist)
    ('Miguel Santos',        '718-555-0120', 'Spanish',        false);  -- 20

-- Bushwick Saturday run of day (blocks 1-12 = Feb 7 Bushwick).
-- Mirrors the mock's visible rows, then continues the day.
insert into appointments (time_block_id, client_id, type, status, doc_status, preparer_id, checked_in_at) values
    (1,  1,  'simple_return', 'done',       'all_docs',      1,    '2026-02-07 08:55-05'),  -- Rosa · Done
    (1,  2,  'itin_w7',       'in_prep',    'all_docs',      2,    '2026-02-07 08:58-05'),  -- Ahmed · CAA · In prep
    (2,  3,  'simple_return', 'in_prep',    'missing',       3,    '2026-02-07 09:25-05'),  -- Wei · docs missing
    (2,  4,  'simple_return', 'checked_in', 'all_docs',      null, '2026-02-07 09:28-05'),  -- Jean-Baptiste · waiting for desk
    (2,  20, 'simple_return', 'booked',     'not_confirmed', 1,    null),                   -- Miguel · slot ended → No-show button live
    (3,  5,  'schedule_c',    'booked',     'not_confirmed', 4,    null),                   -- María · will show Late
    (3,  6,  'simple_return', 'booked',     'all_docs',      3,    null),                   -- Dmitri · Not arrived
    (4,  7,  'itin_w7',       'checked_in', 'all_docs',      2,    '2026-02-07 10:20-05'),
    (4,  8,  'simple_return', 'booked',     'missing',       3,    null),
    (5,  9,  'simple_return', 'booked',     'all_docs',      1,    null),
    (5,  10, 'schedule_c',    'booked',     'all_docs',      4,    null),
    (6,  11, 'simple_return', 'no_show',    'not_confirmed', 3,    null),                   -- reopened seat
    (6,  12, 'itin_w7',       'booked',     'all_docs',      2,    null),
    (7,  13, 'simple_return', 'cancelled',  'not_confirmed', null, null),                   -- reopened seat
    (8,  14, 'simple_return', 'booked',     'all_docs',      1,    null),
    (9,  15, 'schedule_c',    'booked',     'missing',       4,    null),
    (10, 16, 'simple_return', 'booked',     'not_confirmed', 3,    null);

-- a few rows on the other site/day so switching works
-- (blocks 13-20 = Bushwick Sunday, 21-28 = Sunset Park Saturday)
insert into appointments (time_block_id, client_id, type, status, doc_status, preparer_id) values
    (13, 7,  'simple_return', 'booked', 'all_docs',      5),
    (14, 9,  'itin_w7',       'booked', 'not_confirmed', 2),  -- ITIN on Bushwick Sunday: Thasmia (CAA), matching the CAA-lane rule
    (21, 10, 'simple_return', 'booked', 'all_docs',      5),
    (22, 15, 'schedule_c',    'booked', 'missing',       6);
-- Seats that opened up: the waitlist for Bushwick Saturday.
-- Mirrors the mock: one live offer with a countdown, one accepted, one waiting
-- (Nadia needs a CAA — her claim can only convert to a block with a CAA-lane seat).
insert into waitlist_entries
  (site_id, date, client_id, preference, needs_caa, position, status, offered_slot, offer_expires_at) values
  (1, '2026-02-07', 17, 'Spanish · any Saturday · flexible on site', false, 1, 'offered',   '11:30', '10:20'),
  (1, '2026-02-07', 18, 'English · Bushwick only · mornings',        false, 2, 'converted', '10:30', null),
  (1, '2026-02-07', 19, 'Arabic · any site · needs a CAA',           true,  3, 'waiting',   null,    null);
