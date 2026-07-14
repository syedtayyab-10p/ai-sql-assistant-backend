import { Module } from '@nestjs/common';
import { QueryController } from './query.controller';
import { GeminiModule } from '../gemini/gemini.module';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [GeminiModule, DatabaseModule], // Imports provide Config, TypeORM, and Gemini modules
  controllers: [QueryController],
})
export class QueryModule {}
