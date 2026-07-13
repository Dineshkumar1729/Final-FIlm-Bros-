export interface FilmProduct {
  name: string;
  type: 'automotive' | 'flat_glass' | 'both';
  description: string;
  heatRejection: string;
  uvRejection: string;
  warranty: string;
}

export const XPEL_PRODUCTS: FilmProduct[] = [
  {
    name: 'XPEL Prime XR Plus',
    type: 'automotive',
    description: 'Ultra-premium nano-ceramic film offering the highest level of heat shield performance and multi-layer construction.',
    heatRejection: '98% infrared heat rejection',
    uvRejection: '99.9% UV rejection',
    warranty: 'Lifetime transferable warranty against peeling, bubbling, cracking, or fading',
  },
  {
    name: 'XPEL Prime XR',
    type: 'automotive',
    description: 'Premium ceramic film providing excellent infrared heat block and glare protection without signal interference.',
    heatRejection: '88% infrared heat rejection',
    uvRejection: '99% UV rejection',
    warranty: 'Lifetime warranty against fading, peeling, and bubbling',
  },
  {
    name: 'XPEL Prime HP',
    type: 'automotive',
    description: 'High-performance metallic-hybrid film offering style and comfort with moderate solar heat block.',
    heatRejection: '55% heat rejection',
    uvRejection: '99% UV rejection',
    warranty: 'Lifetime warranty against bubbling and peeling',
  },
  {
    name: 'XPEL Vision Architectural',
    type: 'flat_glass',
    description: 'Commercial and residential window film solutions, including solar control, safety/security, and decorative frosted privacy films.',
    heatRejection: 'Up to 85% solar heat rejection depending on shade',
    uvRejection: '99.9% UV protection for fade control',
    warranty: '10-15 year commercial warranty; Lifetime residential warranty',
  }
];

export const SERVICE_AREAS = [
  'Toronto',
  'Mississauga',
  'Brampton',
  'Vaughan',
  'Burlington',
  'Oakville',
  'Milton',
  'Hamilton'
];

export const AFTERCARE_INSTRUCTIONS = {
  automotive: 'Do not roll down your windows for at least 3 to 5 days after installation to allow the film adhesive to cure. Avoid cleaning the inside glass for 30 days. Do not use ammonia-based cleaners (such as Windex); use water or mild soap instead.',
  architectural: 'The window film may appear slightly cloudy or have small water bubbles for 2 to 4 weeks during curing. This is normal and will disappear as the moisture evaporates. Clean only with soft cloths and mild soap water. Never use abrasive scrubbers.',
};

export const ESCALATION_TRIGGERS = [
  'lawsuit',
  'refund',
  'overcharged',
  'terrible',
  'bad install',
  'sue',
  'speak to manager',
  'talk to boss',
  'josh mobile',
  'adam mobile',
  'give me a price right now',
  'give me the price',
  'how much exactly',
];

export const FAQS = [
  {
    q: 'How long does window film installation take?',
    a: 'Automotive tinting typically takes 2 to 4 hours depending on the vehicle. Residential or commercial installations vary based on square footage, but we usually complete standard homes within a single day.',
  },
  {
    q: 'What is the price of window tinting?',
    a: 'Price depends on the size of the vehicle or the square footage of the building. For vehicles, it ranges from $250 for basic films to $650+ for premium ceramic. For properties, we offer a free consultation and estimate.',
  },
  {
    q: 'Does the window film bubble or peel?',
    a: 'We use premium XPEL films which come with a lifetime warranty. They are guaranteed not to bubble, peel, crack, or turn purple.',
  },
  {
    q: 'Can window film help reduce energy bills?',
    a: 'Yes, XPEL Vision commercial and residential films block up to 85% of solar heat, reducing cooling costs by up to 30% during summer months.',
  }
];
