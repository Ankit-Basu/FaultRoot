// Runs before the first paint, so a dark theme does not flash light while React loads. It is a file
// of its own because the server's security rules refuse scripts written inside the page.
const theme = localStorage.getItem('theme');
const systemDark = matchMedia('(prefers-color-scheme: dark)').matches;
if (theme === 'dark' || (theme !== 'light' && systemDark)) {
  document.documentElement.classList.add('dark');
}
