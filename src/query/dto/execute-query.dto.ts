import { IsNotEmpty, IsString } from 'class-validator';

export class ExecuteQueryDto {
  @IsString({ message: 'The SQL payload must be a valid text string.' })
  @IsNotEmpty({ message: 'The SQL payload cannot be empty.' })
  readonly sql: string;
}
