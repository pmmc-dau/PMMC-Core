-- The shared PMMC account is not a member, so its picture has a table of its own, with one row.
create table team.pmmc_account (
    id boolean primary key default true check (id),
    picture text check (length(picture) <= 30000)
);
insert into team.pmmc_account default values;
alter table team.pmmc_account enable row level security;
