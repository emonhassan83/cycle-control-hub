import { Body, Controller, Post, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { v2 as cloudinary } from 'cloudinary';
import type { AuthUser } from '../../common/access.js';
import { CurrentUser } from '../../common/decorators.js';
import type { Env } from '../../config/env.js';

const PURPOSES = ['avatar', 'licence', 'unit', 'listing', 'product', 'inspection', 'work_order', 'review', 'logo'] as const;

export class UploadSignatureDto {
  @ApiProperty({ enum: PURPOSES })
  @IsIn(PURPOSES)
  purpose: (typeof PURPOSES)[number];
}

/**
 * Signed direct uploads to Cloudinary (Q7). The browser uploads the file straight to Cloudinary
 * with these parameters — files never pass through the API (Vercel's 4.5 MB body limit) and the
 * API secret never leaves the server. Uploads land in a per-user folder.
 */
@ApiTags('Uploads')
@ApiBearerAuth()
@Controller('uploads')
export class UploadsController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @Post('signature')
  @ApiOperation({ summary: 'Get signed parameters for a direct Cloudinary upload' })
  sign(@CurrentUser() user: AuthUser, @Body() dto: UploadSignatureDto) {
    const cloudName = this.config.get('CLOUDINARY_CLOUD_NAME', { infer: true });
    const apiKey = this.config.get('CLOUDINARY_API_KEY', { infer: true });
    const apiSecret = this.config.get('CLOUDINARY_API_SECRET', { infer: true });
    if (!cloudName || !apiKey || !apiSecret) throw new ServiceUnavailableException('Uploads are not configured');

    const timestamp = Math.round(Date.now() / 1000);
    const folder = `cyclehub/${dto.purpose}/${user.id}`;
    const params = { timestamp, folder };
    const signature = cloudinary.utils.api_sign_request(params, apiSecret);
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
      apiKey,
      timestamp,
      folder,
      signature,
    };
  }
}
