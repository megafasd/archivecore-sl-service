import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

/** Largest page a list RPC returns; larger requests are rejected. */
export const MAX_PAGE_SIZE = 100;

/** 0 (proto3's default for an unset int32) means "use the default". */
const orDefault =
  (fallback: number) =>
  ({ value }: { value: unknown }) =>
    value === undefined || value === null || value === 0
      ? fallback
      : Number(value);

/** page/limit shared by every list RPC. */
export class PageQueryDto {
  @Transform(orDefault(1))
  @IsInt()
  @Min(1)
  page = 1;

  @Transform(orDefault(MAX_PAGE_SIZE))
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit = MAX_PAGE_SIZE;
}

export const skipOf = (q: PageQueryDto) => (q.page - 1) * q.limit;
