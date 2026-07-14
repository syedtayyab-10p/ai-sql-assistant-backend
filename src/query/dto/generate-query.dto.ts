// src/query/dto/generate-query.dto.ts
import { IsNotEmpty, IsString } from 'class-validator';

export class GenerateQueryDto {
  @IsString({ message: 'The question must be a valid text string.' })
  @IsNotEmpty({ message: 'The question field cannot be empty.' })
  question: string; // Ensure this matches exactly with your JSON key
}
