import { Module } from '@nestjs/common';
import { GeminiSqlService } from './gemini-sql.service';

@Module({
  providers: [GeminiSqlService],
  exports: [GeminiSqlService], // Export so the API controllers can tap into Gemini
})
export class GeminiModule {}
