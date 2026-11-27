import postgres from "postgres";

/**
 * PostgreSQL 연결 (Java 버전과 같은 스키마·데이터를 그대로 쓴다).
 * - bigint(int8)는 숫자로 받는다 (금액·id 모두 Number 범위 안)
 * - date는 'YYYY-MM-DD' 문자열 그대로 (시간대 변환 없이)
 * - numeric(별점·랭킹 점수)은 문자열로 오므로 쓰는 곳에서 Number()로 바꾼다
 * 개발 중 핫 리로드로 연결이 쌓이지 않도록 전역에 한 번만 만든다.
 */
type Sql = ReturnType<typeof postgres>;

const g = globalThis as unknown as { __yp_sql?: Sql };

function create(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL이 설정되지 않았습니다");
  return postgres(url, {
    max: process.env.VERCEL ? 3 : 8,
    prepare: false, // Neon 풀러(pgbouncer)와 함께 쓰기 위해
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
    types: {
      bigint: {
        to: 20,
        from: [20],
        serialize: (x: number | bigint) => x.toString(),
        parse: (x: string) => Number(x),
      },
      date: {
        to: 1082,
        from: [1082],
        serialize: (x: string) => x,
        parse: (x: string) => x,
      },
    },
  });
}

export const sql: Sql = g.__yp_sql ?? (g.__yp_sql = create());

/** 트랜잭션 안에서도 밖에서도 쓰는 쿼리 함수 타입 */
export type Db = Sql | postgres.TransactionSql;
