import 'dotenv/config';
import { createExpressApp } from '../server/app';

const app = createExpressApp();

export default function handler(req: any, res: any) {
  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const ptPath = urlObj.searchParams.get('__pt_path');
    const ptSeo = urlObj.searchParams.get('__pt_seo');

    if (ptSeo === 'sitemap.xml' || ptSeo === 'robots.txt') {
      req.url = `/${ptSeo}`;
    } else if (ptPath !== null) {
      urlObj.searchParams.delete('__pt_path');
      const qs = urlObj.searchParams.toString();
      req.url = `/api/${ptPath.replace(/^\/+/, '')}${qs ? `?${qs}` : ''}`;
    }
  } catch {
    // Keep original req.url if parsing fails
  }

  return app(req, res);
}
