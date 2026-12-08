export function waitForApiResponse(page, pathname, method = 'GET', matches = () => true) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === pathname &&
      response.request().method() === method &&
      matches(url)
    );
  });
}
