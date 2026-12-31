import { Router, type Request } from 'express';
import multer, { MulterError, type FileFilterCallback } from 'multer';
import { sniffImageType } from '../../sprints/sprint-2-signed-upload/sniffImageType.js';
import { requireAuth, type VerifyToken } from '../ex1-2-express-media/requireAuth.js';
import type { AvatarSink } from './avatarSink.js';

export type { AvatarSink } from './avatarSink.js';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set<string>(['image/jpeg', 'image/png', 'image/webp']);

class InvalidAvatarTypeError extends Error {
  constructor() {
    super('invalid_file_type');
    this.name = 'InvalidAvatarTypeError';
  }
}

/** Đồng bộ: trả lời ngay trong lúc gọi. fileFilter của Multer chỉ thấy MIME khai báo, nên đây mới là lớp lọc đầu. */
export function avatarFileFilter(_req: Request, file: Express.Multer.File, cb: FileFilterCallback): void {
  if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
    cb(null, true);
    return;
  }
  cb(new InvalidAvatarTypeError());
}

export interface AvatarRouterDeps {
  verifyToken: VerifyToken;
  sink: AvatarSink;
  cdnBaseUrl: string;
}

export function createAvatarRouter({ verifyToken, sink, cdnBaseUrl }: AvatarRouterDeps): Router {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: AVATAR_MAX_BYTES, files: 1, fields: 0, parts: 1 },
    fileFilter: avatarFileFilter,
  }).single('avatar');

  router.post('/', requireAuth(verifyToken), async (req, res) => {
    try {
      await new Promise<void>((resolve, reject) => {
        upload(req, res, (error: unknown) => (error ? reject(error) : resolve()));
      });
    } catch (error) {
      // Mọi lỗi ở bước đọc multipart là lỗi của client; không trả thông điệp của Multer.
      if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'file_too_large' });
        return;
      }
      if (error instanceof InvalidAvatarTypeError) {
        res.status(400).json({ error: 'invalid_file_type' });
        return;
      }
      res.status(400).json({ error: 'invalid_upload' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'file_required' });
      return;
    }
    // Lớp magic byte thật: nội dung phải là ảnh và phải trùng với MIME đã khai báo.
    const sniffed = sniffImageType(file.buffer);
    if (!sniffed || sniffed !== file.mimetype) {
      res.status(400).json({ error: 'content_mismatch' });
      return;
    }
    const key = await sink.save({ uid: String(res.locals.uid), bytes: file.buffer, contentType: sniffed });
    res.status(201).json({ avatarUrl: `${cdnBaseUrl.replace(/\/+$/, '')}/${key}` });
  });

  return router;
}
