/* eslint-disable eslint/max-statements */
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type MicroserviceOptions, Transport } from '@nestjs/microservices';
import { type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { QUEUES } from '@social-network/contracts';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { type Env, parseCorsOrigins } from './config/env';
import { buildOpenApiDocument } from './openapi/openapi';

const PREFETCH_COUNT = 10;

function isOpenApiDocument(value: unknown): value is OpenAPIObject {
  return (
    typeof value === 'object' &&
    value !== null &&
    'openapi' in value &&
    'info' in value &&
    'paths' in value &&
    typeof value.openapi === 'string'
  );
}

function requireOpenApiDocument(value: unknown): OpenAPIObject {
  if (!isOpenApiDocument(value)) {
    throw new Error('The generated OpenAPI document is malformed');
  }

  return value;
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.enableCors({
    origin: parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true })),
  });

  SwaggerModule.setup('docs', app, requireOpenApiDocument(buildOpenApiDocument()), {
    jsonDocumentUrl: 'docs-json',
  });

  const rabbitmqUrl = config.get('RABBITMQ_URL', { infer: true });

  const microserviceOptions: MicroserviceOptions = {
    options: {
      noAck: false,
      prefetchCount: PREFETCH_COUNT,
      queue: QUEUES.gateway,
      queueOptions: { durable: true },
      urls: [rabbitmqUrl],
    },
    transport: Transport.RMQ,
  };

  // HTTP stays for the frontend; RabbitMQ is used to talk to microservices.
  app.connectMicroservice<MicroserviceOptions>(microserviceOptions, { inheritAppConfig: true });

  app.enableShutdownHooks();
  await app.startAllMicroservices();
  await app.listen(config.get('PORT', { infer: true }));
}

void bootstrap();
