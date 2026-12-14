import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

export const getDatabaseConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  const url = configService.get<string>('DATABASE_URL');
  const useSsl = configService.get<string>('DB_SSL') === 'true';

  return {
    type: 'postgres',
    // Use DATABASE_URL (Neon / Supabase / Vercel Postgres) if set, else separate vars
    ...(url
      ? { url }
      : {
          host: configService.get<string>('DB_HOST', 'localhost'),
          port: configService.get<number>('DB_PORT', 5432),
          username: configService.get<string>('DB_USERNAME', 'postgres'),
          password: configService.get<string>('DB_PASSWORD', 'postgres'),
          database: configService.get<string>('DB_DATABASE', 'warehouse_db'),
        }),
    // Picks up every entity registered with TypeOrmModule.forFeature (works after bundling on Vercel)
    autoLoadEntities: true,
    // Set DB_SYNC=true once to create tables in a fresh cloud DB, then set it back to false
    synchronize:
      configService.get<string>('DB_SYNC') === 'true' ||
      configService.get<string>('NODE_ENV') !== 'production',
    logging: configService.get<string>('NODE_ENV') === 'development',
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  };
};
