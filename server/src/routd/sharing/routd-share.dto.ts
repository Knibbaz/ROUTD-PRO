import { routdShareCreateRequestSchema } from '@trek/shared';

import { createZodDto } from 'nestjs-zod';

export class RoutdShareCreateDto extends createZodDto(routdShareCreateRequestSchema) {}
