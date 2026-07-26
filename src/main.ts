import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WinstonModule } from 'nest-winston';
import { AppModule } from './app.module';
import { loadAppConfig } from './infrastructure/config/app-config';
import { winstonConfig } from './shared/logging/winston.config';
import { CORRELATION_HEADER } from './shared/logging/correlation-id';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: WinstonModule.createLogger(winstonConfig),
  });

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: false, transform: true }),
  );

  const swagger = new DocumentBuilder()
    .setTitle('Billing Service — Oficina Mecânica (Fase 4)')
    .setDescription(
      'Microsserviço de orçamento + pagamento (Mercado Pago). Participante do Saga orquestrado. ' +
        'Consome comandos billing.* e publica eventos billing.*. ' +
        `Correlation ID via header \`${CORRELATION_HEADER}\`.`,
    )
    .setVersion('1.0')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger));

  const cfg = loadAppConfig();
  await app.listen(cfg.port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(
    `Billing Service listening on http://0.0.0.0:${cfg.port} ` +
      `[messaging=${cfg.messagingDriver}, mp=${cfg.mpDriver}]`,
  );
}

bootstrap();
