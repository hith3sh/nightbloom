// Fixed storefront data and helpers. Contact details and page texts are in the database (see src/lib/site.ts).

export const sizeGuide = {
  columns: ['Label Size', 'UK', 'Waist', 'Hips', 'Height'],
  rows: [
    { size: 'XS', uk: '6', waist: '24.4-26', hips: '34.3-35.9', height: `5'3"-5'5"`, rise: '22.1', inseam: '8.7' },
    { size: 'S', uk: '8', waist: '26-27.6', hips: '35.9-37.4', height: `5'5"-5'7"` },
    { size: 'M', uk: '10', waist: '27.6-29.2', hips: '37.4-39', height: `5'7"-5'9"` },
    { size: 'L', uk: '12/14', waist: '29.6-31.9', hips: '39.4-41.8', height: `5'9"-5'11"` },
    { size: 'XL', uk: '16', waist: '31.9-34.3', hips: '41.8-44.1', height: `5'9"-5'11"` },
  ] as { size: string; uk: string; waist: string; hips: string; height: string; rise?: string; inseam?: string }[],
};

export function whatsappLink(number: string, message: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function formatPrice(value: number) {
  const [whole, cents] = value.toFixed(2).split('.');
  return { whole: Number(whole).toLocaleString('en-US'), cents };
}
