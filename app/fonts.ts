// We removed next/font/google because it fails the build if the local network 
// can't reach Google's servers. We now use a standard CSS fallback which is 
// 100% reliable and doesn't block the build.
export const fontCairo = {
  variable: 'font-cairo',
};
