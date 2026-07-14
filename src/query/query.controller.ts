import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { GeminiSqlService } from '../gemini/gemini-sql.service';
import { DatabaseMetadataService } from '../database/database-metadata.service';
import { GenerateQueryDto } from './dto/generate-query.dto';
import { ExecuteQueryDto } from './dto/execute-query.dto';

@Controller('query')
export class QueryController {
  private readonly logger = new Logger(QueryController.name);

  constructor(
    private readonly geminiSqlService: GeminiSqlService,
    private readonly metadataService: DatabaseMetadataService,
    private readonly dataSource: DataSource, // Inject TypeORM DataSource for direct database execution
  ) {}

  @Post('generate')
  @HttpCode(HttpStatus.OK)
  async generate(@Body() body: GenerateQueryDto): Promise<{ sql: string }> {
    const schemaMetadata =
      await this.metadataService.getCompressedSchemaForLLM();
    const generatedSql = await this.geminiSqlService.generateSql(
      body.question,
      schemaMetadata,
    );
    return { sql: generatedSql };
  }

  /**
   * Endpoint: POST /query/execute
   * Verifies, cleans, and runs raw SELECT queries against the database using TypeORM.
   */
  @Post('execute')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async execute(@Body() body: ExecuteQueryDto): Promise<any[]> {
    // 1. Initial whitespace normalization and trimming
    let sanitizedSql = body.sql.replace(/\s+/g, ' ').trim();

    // 2. Strict Read-Only Initiation Check (Case-Insensitive)
    const upperCaseSql = sanitizedSql.toUpperCase();
    if (
      !upperCaseSql.startsWith('SELECT ') &&
      !upperCaseSql.startsWith('SELECT(')
    ) {
      throw new BadRequestException(
        'Security Exception: Unauthorized database operation. Only read-only SELECT actions are permitted.',
      );
    }

    // 3. Command Piggybacking & Chaining Mitigation (Semicolon Check)
    if (sanitizedSql.includes(';')) {
      const semicolonCount = (sanitizedSql.match(/;/g) || []).length;
      const endsWithSemicolon = sanitizedSql.endsWith(';');

      if (semicolonCount > 1 || !endsWithSemicolon) {
        throw new BadRequestException(
          'Security Exception: Multiple commands or query chaining detected. Batch execution is strictly blocked.',
        );
      }

      // Safe Sanitization: Strip the trailing semicolon to allow clean execution
      sanitizedSql = sanitizedSql.slice(0, -1).trim();
    }

    // 4. Secure Database Execution Layer
    try {
      // Execute the verified raw SQL statement directly against MySQL
      const results = await this.dataSource.query(sanitizedSql);

      // Return raw data array (e.g., row objects) back to the user interface
      return results;
    } catch (dbError) {
      // Log the exact syntax error or connection problem locally for developers to trace
      this.logger.error(
        `Database Runtime Failure on query [${sanitizedSql}]: ${dbError.message}`,
        dbError.stack,
      );

      // Throw an opaque error message to avoid revealing internal column architectures or server tracks
      throw new InternalServerErrorException(
        'Database Execution Error: The SQL query generated has invalid syntax or failed to run.',
      );
    }
  }
}
