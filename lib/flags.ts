/**
 * Hotlink insurance: when WikiArt's CDN starts refusing hotlinked images,
 * flip this to true and the frame will route image requests through
 * /api/img on our own origin instead. Default off — hotlinking works and
 * the proxy spends Vercel bandwidth for nothing.
 */
export const IMAGE_PROXY_ENABLED = false;
