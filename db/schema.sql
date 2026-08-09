drop table if exists waitlist_entries, appointments, clients, time_blocks, preparers, sites cascade;

  create table sites (
    id          serial primary key,
    name        text not null,
    borough     text,
    is_virtual  boolean not null default false
  );
  
  create table preparers ( 
    id            serial primary key,
    name          text not null,
    certification text not null check (certification in ('basic', 'advanced', 'caa'))
  );

  create table time_blocks (
    id               serial primary key,
    site_id          int not null references sites(id),
    date             date not null,
    start_time       time not null,
    end_time         time not null,
    derived_capacity int not null,
    manual_override  int,          -- typed by coordinator; wins when present
    caa_capacity     int not null default 0,  -- CAA lane: seats for ITIN / W-7 work
    caa_override     int,
    status           text not null default 'open'
                     check (status in ('open', 'closed', 'cancelled')),
    unique (site_id, date, start_time)
  );
  
  create table clients (
    id           serial primary key,
    full_name    text not null,
    phone        text not null,
    language     text,
    is_returning boolean not null default false
  );

  create index clients_phone_idx on clients (phone);  -- lookup key, NOT unique

  create table appointments (
    id            serial primary key,
    time_block_id int not null references time_blocks(id),
    client_id     int not null references clients(id),
    type          text not null check (type in ('simple_return', 'itin_w7', 'schedule_c')),
    channel       text not null default 'phone' 
                  check (channel in ('phone', 'online', 'walk_in')),
    status        text not null default 'booked'
                  check (status in ('booked', 'checked_in', 'in_prep', 'done', 'no_show', 'cancelled')),
    doc_status    text not null default 'not_confirmed'
                  check (doc_status in ('all_docs', 'missing', 'not_confirmed')),
    preparer_id   int references preparers(id),
    checked_in_at timestamptz, 
    created_at    timestamptz not null default now(),
    cancelled_at  timestamptz
  );
  
  -- one active booking per client per block (backstop from the Task 1 design)
  create unique index one_active_per_client_per_block
    on appointments (client_id, time_block_id)
    where status not in ('cancelled', 'no_show');

  create table waitlist_entries (
    id                serial primary key,
    site_id           int not null references sites(id),
    date              date not null,
    client_id         int not null references clients(id),
    preference        text,             -- coordinator note: "Spanish · any Saturday · flexible on site"
    needs_caa         boolean not null default false,
    position          int not null,
    status            text not null default 'waiting'
                      check (status in ('waiting', 'offered', 'converted', 'expired')),
    offered_slot      time,             -- which reopened slot was offered
    offer_expires_at  time              -- countdown is derived from this vs the clock
  );