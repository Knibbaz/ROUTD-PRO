import {
  routdAdviserAddRequestSchema,
  routdAgencyCreateRequestSchema,
  routdAgencyUpdateRequestSchema,
  routdClientCreateRequestSchema,
  routdTripCreateRequestSchema,
  routdTripUpdateRequestSchema,
} from '@trek/shared';

import { createZodDto } from 'nestjs-zod';

export class RoutdAgencyUpdateDto extends createZodDto(routdAgencyUpdateRequestSchema) {}
export class RoutdClientCreateDto extends createZodDto(routdClientCreateRequestSchema) {}
export class RoutdTripCreateDto extends createZodDto(routdTripCreateRequestSchema) {}
export class RoutdTripUpdateDto extends createZodDto(routdTripUpdateRequestSchema) {}
export class RoutdAgencyCreateDto extends createZodDto(routdAgencyCreateRequestSchema) {}
export class RoutdAdviserAddDto extends createZodDto(routdAdviserAddRequestSchema) {}
