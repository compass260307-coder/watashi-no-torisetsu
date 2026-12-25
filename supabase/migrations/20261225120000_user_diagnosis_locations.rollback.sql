-- 20261225120000_user_diagnosis_locations.sql を戻す。貯めた国・都道府県は消える。
begin;
drop table if exists public.user_diagnosis_locations;
commit;
