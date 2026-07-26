import { Logger } from '@nestjs/common';
import { BeforeAll } from '@cucumber/cucumber';

// Silencia os logs do Nest durante o BDD para a saída ficar legível.
BeforeAll(function () {
  Logger.overrideLogger(false);
});
