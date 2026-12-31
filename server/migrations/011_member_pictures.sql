-- A member's own small picture, as text the browser can show directly. Short enough for one cell of the backup.
alter table team.members add picture text check (length(picture) <= 30000);
