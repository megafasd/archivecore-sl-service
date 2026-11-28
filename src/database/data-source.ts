// DataSource for the TypeORM CLI (npm run migration:run / migration:revert).
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { typeOrmOptions } from './typeorm.config';

export default new DataSource(typeOrmOptions(process.env));
