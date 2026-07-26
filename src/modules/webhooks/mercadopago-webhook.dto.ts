import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

/** O MP notifica em dois formatos: `{ data: { id } }` e o legado com a chave literal `data.id`. */
export class MercadoPagoWebhookDto {
  @ApiPropertyOptional({ example: 'payment' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ example: 'payment' })
  @IsOptional()
  @IsString()
  topic?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  data?: { id?: string };

  @ApiProperty({ required: false, description: 'id do pagamento no MP (formato alternativo)' })
  @IsOptional()
  @IsString()
  'data.id'?: string;
}
