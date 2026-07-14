import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { QueryModule } from './query/query.module'; // 1. Add this import statement

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Makes ConfigService available everywhere
    }),
    DatabaseModule, // Handles database connection cleanly
    QueryModule, // 2. Register your query module here to open up the routes
  ],
})
export class AppModule {}
