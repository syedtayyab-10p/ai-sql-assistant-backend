import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class DatabaseMetadataService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Fetches schema and returns an ultra-compact string explicitly optimized for LLM token budgets.
   */
  async getCompressedSchemaForLLM(): Promise<string> {
    try {
      const currentDb = this.dataSource.driver.database;
      if (!currentDb) throw new Error('No active database connection.');

      const [tables, columns, relations] = await Promise.all([
        this.getTables(currentDb),
        this.getColumns(currentDb),
        this.getForeignKeys(currentDb),
      ]);

      return this.generateCompactMarkdown(tables, columns, relations);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed compressing schema for LLM: ${error.message}`,
      );
    }
  }

  private async getTables(databaseName: string): Promise<any[]> {
    return this.dataSource.query(
      `SELECT TABLE_NAME as tableName FROM information_schema.TABLES 
       WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
      [databaseName],
    );
  }

  private async getColumns(databaseName: string): Promise<any[]> {
    return this.dataSource.query(
      `SELECT TABLE_NAME as tableName, COLUMN_NAME as columnName, DATA_TYPE as dataType, COLUMN_KEY as columnKey
       FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, ORDINAL_POSITION`,
      [databaseName],
    );
  }

  private async getForeignKeys(databaseName: string): Promise<any[]> {
    return this.dataSource.query(
      `SELECT TABLE_NAME as tableName, COLUMN_NAME as columnName, REFERENCED_TABLE_NAME as refTable, REFERENCED_COLUMN_NAME as refCol
       FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL`,
      [databaseName],
    );
  }

  /**
   * Transforms raw schema maps into a high-density, low-token text representation.
   */
  private generateCompactMarkdown(
    tables: any[],
    columns: any[],
    relations: any[],
  ): string {
    let output = '### DATABASE SCHEMA ###\n';

    for (const table of tables) {
      const currentTableName = table.tableName;
      output += `\nTable: ${currentTableName}\n`;

      // Filter and append columns inline to save vertical space/newlines
      const tableColumns = columns.filter(
        (col) => col.tableName === currentTableName,
      );
      const columnStrings = tableColumns.map((col) => {
        const pkMarker = col.columnKey === 'PRI' ? ' [PK]' : '';
        return `${col.columnName} (${col.dataType}${pkMarker})`;
      });
      output += `  Cols: ${columnStrings.join(', ')}\n`;

      // Filter and append foreign keys efficiently
      const tableRelations = relations.filter(
        (rel) => rel.tableName === currentTableName,
      );
      if (tableRelations.length > 0) {
        const fkStrings = tableRelations.map(
          (rel) => `${rel.columnName}->${rel.refTable}.${rel.refCol}`,
        );
        output += `  FKs: ${fkStrings.join(', ')}\n`;
      }
    }

    return output.trim();
  }
}
