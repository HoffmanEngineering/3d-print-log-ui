/**
 * Whether a URL is a print sent by the Cura plugin or the slicer uploader. They open
 * `/prints/new/cura?cura_version=…`, which the router redirects to `/prints/new/edit` before
 * any guard runs, so both paths count. A plain `/prints/new/edit` is someone adding a print.
 */
export function isSlicerHandoff(url: string): boolean {
  const [path, query = ''] = url.split('#')[0].split('?');
  return (
    path === '/prints/new/cura' ||
    (path === '/prints/new/edit' &&
      new URLSearchParams(query).has('cura_version'))
  );
}
