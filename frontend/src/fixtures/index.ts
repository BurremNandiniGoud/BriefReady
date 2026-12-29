import type {
  AnalysisResult,
  ClientReplyUpdate,
  DependencyNode,
  DependencyEdge,
  Decision,
  ClarificationQuestion,
  Scenario,
  Deliverable,
} from '../services/contract'

export interface Sample extends AnalysisResult {
  request: string
  reply: string
  update: ClientReplyUpdate
}
function source(quote: string, messageId = 'request', label = 'Original request') {
  return [{ quote, messageId, label }]
}
function decision(
  id: string,
  title: string,
  status: Decision['status'],
  quote?: string,
  section?: Decision['section'],
): Decision {
  return {
    id,
    title,
    type: 'decision',
    status,
    section,
    sources: quote ? source(quote) : undefined,
  }
}
function ask(
  decisionId: string,
  title: string,
  blocking: number,
  scope?: number,
  urgency?: number,
): ClarificationQuestion {
  return { id: 'ask-' + decisionId, title, type: 'question', decisionId, blocking, scope, urgency }
}
function task(id: string, title: string): Deliverable {
  return { id, title, type: 'deliverable' }
}
function branch(
  id: string,
  decisionId: string,
  title: string,
  items: string[],
  question: string,
): DependencyNode[] {
  const option: Scenario = { id, decisionId, title, type: 'scenario' }
  return [
    option,
    { ...decision(id + '-choice', items[0], 'missing'), scenarioId: id },
    ...items.slice(1).map((t, i) => ({ ...task(id + '-' + i, t), scenarioId: id })),
    { ...ask(id + '-choice', question, 60), scenarioId: id },
  ]
}
function links(...pairs: string[][]): DependencyEdge[] {
  return pairs.map(([from, to]) => ({ from, to }))
}
function resolve(
  id: string,
  title: string,
  quote: string,
  section?: Decision['section'],
): Decision {
  return {
    ...decision(id, title, 'confirmed', undefined, section),
    sources: source(quote, 'reply', 'Client reply'),
  }
}
function answered(q: ClarificationQuestion, answer: string): ClarificationQuestion {
  return { ...q, resolved: true, answer, sources: source(answer, 'reply', 'Client reply') }
}
const booking = ask(
  'method',
  'Who should confirm bookings, your staff or the website automatically?',
  100,
  100,
)
const launch = ask('launch', 'What date should the website go live?', 90, 70, 100)
const live = ask(
  'method',
  'If booking is instant, where should we check live table availability?',
  20,
)
live.id = 'ask-live'
const restaurant: Sample = {
  id: 'restaurant',
  title: 'Restaurant website',
  request:
    'We need a one-page restaurant website with online table booking. I’ll send the photos by 10 January. Please launch ASAP.',
  nodes: [
    {
      ...decision('page', 'One-page restaurant website', 'confirmed'),
      sources: [{ ...source('one-page restaurant website')[0], start: 10, end: 37 }],
    },
    decision('booking', 'Online table booking', 'confirmed', 'online table booking', 'functional'),
    decision(
      'provider',
      'Client supplies the photos',
      'confirmed',
      'I’ll send the photos',
      'responsibilities',
    ),
    decision('photo', 'Photos due by 10 January', 'confirmed', 'by 10 January', 'deadlines'),
    decision('method', 'Booking confirmation method', 'unclear', 'online table booking'),
    decision('launch', 'Launch date', 'unclear', 'Please launch ASAP.'),
    decision('text', 'Website text owner', 'missing'),
    decision('approval', 'Approval criteria', 'missing'),
    booking,
    launch,
    live,
    ask('text', 'Who will supply the website text?', 40, 35),
    ask('approval', 'What must be approved before launch?', 25, 20),
    task('site', 'Build a one-page restaurant website'),
    task('form', 'Enable online table booking'),
    task('images', 'Receive client photos by 10 January'),
    ...branch(
      'staff',
      'method',
      'Staff confirmation',
      ['Customer contact details', 'Booking request form', 'Staff confirmation workflow'],
      'Which contact details should guests leave?',
    ),
    ...branch(
      'auto',
      'method',
      'Automatic confirmation',
      ['Live table availability', 'Reservation management', 'Double-booking prevention'],
      'Which system maintains live availability?',
    ),
  ],
  edges: links(
    ['page', 'site'],
    ['page', 'booking'],
    ['booking', 'method'],
    ['method', 'approval'],
    ['method', 'form'],
    ['provider', 'photo'],
    ['photo', 'images'],
    ['photo', 'launch'],
    ['text', 'launch'],
    ['launch', 'approval'],
  ),
  reply: 'Our staff will call to confirm each booking. Please launch on 24 January.',
  update: {
    messageId: 'reply',
    reason: 'Staff will confirm by phone. The client supplied a launch date.',
    upserts: [
      resolve(
        'method',
        'Staff confirm bookings by phone',
        'Our staff will call to confirm each booking.',
        'functional',
      ),
      resolve('launch', 'Launch on 24 January', 'Please launch on 24 January.', 'deadlines'),
      answered(booking, 'Our staff will call to confirm each booking.'),
      answered(launch, 'Please launch on 24 January.'),
      { ...live, applicable: false },
      {
        ...task('form', 'Enable online booking with staff confirmation by phone'),
        sources: source('Our staff will call to confirm each booking.', 'reply', 'Client reply'),
      },
    ],
  },
}

const payment = ask('pay', 'How should customers pay for orders?', 95, 95)
const ecommerce: Sample = {
  id: 'shop',
  title: 'E-commerce application',
  request:
    'We sell pottery. We need an online shop with a product catalogue and a basket.\nWe want payments but haven’t chosen a provider. No international delivery.',
  nodes: [
    decision(
      'shop',
      'Online pottery shop',
      'confirmed',
      'We sell pottery. We need an online shop',
      'overview',
    ),
    decision('catalogue', 'Product catalogue', 'confirmed', 'product catalogue', 'functional'),
    decision('cart', 'Shopping basket', 'confirmed', 'a basket', 'functional'),
    decision(
      'pay',
      'Payment provider',
      'unclear',
      'We want payments but haven’t chosen a provider.',
    ),
    decision('ship', 'Domestic shipping fees', 'missing'),
    decision('returns', 'Return policy', 'missing'),
    payment,
    ask('ship', 'How should domestic shipping fees be calculated?', 70, 50),
    ask('returns', 'What is your return policy?', 25, 30),
    task('browse', 'Build product catalogue'),
    task('basket', 'Build shopping basket'),
    {
      type: 'exclusion',
      id: 'abroad',
      title: 'International delivery',
      sources: source('No international delivery.'),
    },
    { type: 'unsupported', id: 'loyalty', title: 'Loyalty programme' },
    ...branch(
      'card',
      'pay',
      'Card checkout',
      ['Card provider', 'Hosted checkout', 'Payment status page'],
      'Which card processor would you prefer?',
    ),
    ...branch(
      'cod',
      'pay',
      'Pay on delivery',
      ['Collection process', 'Order confirmation', 'Collection instructions'],
      'Who collects payment?',
    ),
  ],
  edges: links(
    ['shop', 'catalogue'],
    ['catalogue', 'browse'],
    ['catalogue', 'cart'],
    ['cart', 'basket'],
    ['cart', 'pay'],
    ['pay', 'ship'],
    ['pay', 'returns'],
    ['ship', 'abroad'],
  ),
  reply: 'Customers will pay on delivery.',
  update: {
    messageId: 'reply',
    upserts: [
      resolve('pay', 'Pay on delivery', 'Customers will pay on delivery.', 'functional'),
      answered(payment, 'Customers will pay on delivery.'),
      task('collect', 'Support payment on delivery'),
    ],
    addEdges: links(['pay', 'collect']),
  },
}
const pages = ask('pages', 'Should the projects be on the main page or a separate page?', 100, 80)
const portfolio: Sample = {
  id: 'folio',
  title: 'Portfolio website',
  request:
    'Please create a one-page photography portfolio. I’ll supply the images.\nAdd a separate projects page too. I’d like it ready this spring.',
  nodes: [
    decision('site', 'Photography portfolio', 'confirmed', 'photography portfolio'),
    decision(
      'images',
      'Client supplies images',
      'confirmed',
      'I’ll supply the images.',
      'responsibilities',
    ),
    decision('pages', 'Portfolio page structure', 'unclear', 'one-page photography portfolio'),
    decision('date', 'Delivery date', 'unclear', 'this spring'),
    decision('contact', 'Contact method', 'missing'),
    pages,
    {
      type: 'conflict',
      id: 'review',
      title: 'Page structure needs review',
      sources: [...source('one-page photography portfolio'), ...source('a separate projects page')],
    },
    ask('date', 'What is the exact delivery date?', 75, 45, 80),
    ask('contact', 'How should potential clients get in touch?', 35),
    task('gallery', 'Create photography portfolio'),
    task('photos', 'Collect client images'),
    ...branch(
      'single',
      'pages',
      'One page',
      ['Project order', 'Projects section', 'Anchor navigation'],
      'Which project should come first?',
    ),
    ...branch(
      'multi',
      'pages',
      'Separate page',
      ['Page title', 'Projects page', 'Page navigation'],
      'What should we call the projects page?',
    ),
  ],
  edges: links(
    ['site', 'pages'],
    ['pages', 'gallery'],
    ['pages', 'date'],
    ['images', 'photos'],
    ['photos', 'gallery'],
    ['pages', 'contact'],
  ),
  reply: 'Keep all projects on the main page.',
  update: {
    messageId: 'reply',
    upserts: [
      resolve('pages', 'All projects on the main page', 'Keep all projects on the main page.'),
      answered(pages, 'Keep all projects on the main page.'),
      { type: 'conflict', id: 'review', title: 'Page structure', applicable: false },
    ],
  },
}
export const samples = [restaurant, ecommerce, portfolio]
