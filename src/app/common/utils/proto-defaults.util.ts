/**
 * proto3 sends '' for an unset string. Use with class-transformer's @Transform so
 * @IsOptional() treats it as absent: @Transform(emptyToUndefined).
 */
export const emptyToUndefined = ({ value }: { value: unknown }) =>
  value === '' ? undefined : value;
