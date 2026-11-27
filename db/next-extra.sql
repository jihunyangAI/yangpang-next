-- =====================================================================
-- Next.js(Vercel) 버전에서만 더하는 테이블. Java 버전 스키마(V1~V31) 위에 실행한다.
-- 여러 번 실행해도 괜찮게 작성 (if not exists).
-- =====================================================================

-- 시뮬레이터를 요청이 올 때 따라잡기 위한 "마지막 실행 시각" (동시에 여러 번 돌지 않도록)
create table if not exists sim_tick (
    id      int primary key,
    last_at timestamptz
);
insert into sim_tick(id, last_at) values (1, null) on conflict (id) do nothing;

-- 시뮬레이터 안에서 주기 작업(1시간마다 캐시 소멸 등)의 마지막 실행 시각
create table if not exists sim_job (
    name    varchar(40) primary key,
    last_at timestamptz not null
);
