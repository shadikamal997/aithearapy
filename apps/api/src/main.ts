import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Enable cookie parser for HTTP-only cookies
  app.use(cookieParser());
  
  // Enable CORS with credentials
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3001',
    credentials: true,
  });
  
  await app.listen(process.env.PORT ?? 4000);
  console.log(`🚀 API server running on http://localhost:${process.env.PORT ?? 4000}`);
}
bootstrap();
