/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ============================================================================
// INDUSTRY DEFINITIONS
// ============================================================================

const industries = [
  {
    name: 'Hair Salon',
    code: 'hair_salon',
    defaultSettings: {
      greeting:
        "Thank you for calling! I'm Lucie, your virtual assistant. How can I help you today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thank you for calling! How can I help you with your hair care needs today?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowRescheduling: true,
      requireServiceSelection: true,
    },
    complianceRules: {
      rules: [
        'Always confirm the service type before booking',
        'Mention if a patch test is required for color services',
        'Ask about allergies before booking chemical treatments',
      ],
    },
    terminology: {
      balayage: 'A freehand hair coloring technique that creates natural-looking highlights',
      highlights: 'Lightening sections of hair to add dimension',
      lowlights: 'Adding darker strands to create depth',
      'keratin treatment': 'A smoothing treatment that reduces frizz for several months',
      toner: 'A product used to neutralize unwanted tones in colored hair',
      'deep conditioning': 'An intensive moisturizing treatment for damaged hair',
    },
  },
  {
    name: 'Medical Clinic',
    code: 'medical_clinic',
    defaultSettings: {
      greeting:
        "Thank you for calling. I'm Lucie, the virtual assistant. How may I help you today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thank you for calling. How may I assist you with your healthcare needs?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowRescheduling: true,
      requirePatientVerification: true,
    },
    complianceRules: {
      rules: [
        'NEVER discuss specific medical conditions or provide medical advice',
        'Always recommend speaking to a healthcare provider for medical questions',
        'Do not confirm or deny patient information to unverified callers',
        'For emergencies, always direct caller to 911 or emergency services',
        'Maintain HIPAA compliance - do not share patient information',
        'Verify patient identity before discussing appointments',
      ],
    },
    terminology: {
      'wellness visit': 'A routine checkup to maintain overall health',
      'follow-up': 'A subsequent appointment to review treatment progress',
      referral: 'A recommendation to see a specialist',
      'prior authorization': 'Insurance approval required before certain procedures',
      copay: 'The fixed amount a patient pays for a covered service',
    },
  },
  {
    name: 'Auto Service',
    code: 'auto_service',
    defaultSettings: {
      greeting: "Thanks for calling! I'm Lucie. How can I help with your vehicle today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thanks for calling! How can I help with your vehicle service needs?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      requireVehicleInfo: true,
    },
    complianceRules: {
      rules: [
        'Always ask for vehicle make, model, and year',
        'Do not provide price estimates without knowing the specific vehicle',
        'Recommend inspection for unknown issues before quoting repairs',
      ],
    },
    terminology: {
      'oil change': 'Replacing engine oil and filter, typically every 3,000-7,500 miles',
      'brake inspection': 'Checking brake pads, rotors, and fluid levels',
      alignment: 'Adjusting wheel angles to manufacturer specifications',
      diagnostic: 'Using computer tools to identify vehicle issues',
      'tune-up': 'Routine maintenance including spark plugs, filters, and fluids',
    },
  },
  {
    name: 'Dental Office',
    code: 'dental_office',
    defaultSettings: {
      greeting: "Thank you for calling! I'm Lucie. How can I help with your dental care today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thank you for calling! How can I assist with your dental needs?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowEmergencySlots: true,
    },
    complianceRules: {
      rules: [
        'For dental emergencies (severe pain, trauma), offer same-day appointment or emergency referral',
        'Always confirm if patient has dental insurance',
        'Do not provide specific treatment recommendations - only schedule consultation',
        'Maintain HIPAA compliance for patient information',
      ],
    },
    terminology: {
      cleaning: 'Professional teeth cleaning and polishing',
      filling: 'Restoring a tooth damaged by decay',
      crown: 'A cap placed over a damaged tooth',
      'root canal': 'Treatment to save a severely infected tooth',
      extraction: 'Removal of a tooth',
      'x-rays': 'Dental imaging to detect hidden issues',
    },
  },
  {
    name: 'Spa & Wellness',
    code: 'spa_wellness',
    defaultSettings: {
      greeting: "Welcome to our spa! I'm Lucie. How can I help you relax today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Welcome! How can I help you with your wellness journey today?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowPackages: true,
    },
    complianceRules: {
      rules: [
        'Ask about health conditions before booking massage services',
        'Mention if services are contraindicated for pregnant clients',
        'Recommend arrival 15 minutes early for first-time guests',
      ],
    },
    terminology: {
      'Swedish massage': 'A gentle, relaxing full-body massage',
      'deep tissue': 'Focused massage targeting deeper muscle layers',
      'hot stone': 'Massage using heated stones for muscle relaxation',
      facial: 'Skin treatment including cleansing, exfoliation, and moisturizing',
      'body wrap': 'Treatment where body is wrapped in products for detoxification',
      aromatherapy: 'Using essential oils to enhance relaxation',
    },
  },
  // ============================================================================
  // NEW INDUSTRIES
  // ============================================================================
  {
    name: 'Restaurant & Cafe',
    code: 'restaurant_cafe',
    defaultSettings: {
      greeting:
        "Thank you for calling! I'm Lucie. How can I help you with your dining experience today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting:
          'Thank you for calling! Would you like to make a reservation or do you have a question about our menu?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowRescheduling: true,
      requirePartySize: true,
    },
    complianceRules: {
      rules: [
        'Always confirm party size and date/time for reservations',
        'Ask about dietary restrictions or allergies',
        'Mention if there is a deposit required for large parties',
        'Inform about cancellation policy for reservations',
      ],
    },
    terminology: {
      reservation: 'A booking to hold a table at a specific time',
      'walk-in': 'Guests arriving without a reservation',
      'prix fixe': 'A set menu at a fixed price',
      'tasting menu': "A multi-course meal showcasing chef's selections",
      'corkage fee': 'Fee charged when guests bring their own wine',
      'private dining': 'A separate room for private events or parties',
    },
  },
  {
    name: 'Delivery',
    code: 'delivery',
    defaultSettings: {
      greeting: "Thank you for calling! I'm Lucie. Would you like to place an order today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting:
          "Thank you for calling! I'd be happy to help you place an order. Would you like delivery or pickup?",
      },
      enableOrders: true,
      enableMenuManagement: true,
      orderTypes: ['delivery', 'pickup'],
      defaultTaxRate: 0.08,
      defaultDeliveryFee: 5.0,
      estimatedPrepTime: 30,
      estimatedDeliveryTime: 45,
    },
    callFlowConfig: {
      allowOrdering: true,
      allowOrderModification: true,
      requireDeliveryAddress: true,
      requirePhoneNumber: true,
      confirmOrderTotal: true,
    },
    complianceRules: {
      rules: [
        'Always confirm each item with the customer before adding to order',
        'Repeat the complete order before finalizing',
        'Confirm delivery address for delivery orders',
        'Provide estimated ready time for pickup or delivery time for delivery',
        'Ask about any food allergies or dietary restrictions',
        'Confirm payment method if required',
      ],
    },
    terminology: {
      delivery: 'Order brought to customer location',
      pickup: 'Customer picks up order at store location',
      'estimated time': 'Approximate time until order is ready or delivered',
      customization: 'Special modifications to menu items (e.g., size, toppings)',
      'delivery fee': 'Additional charge for delivery service',
      'minimum order': 'Minimum purchase amount required for delivery',
    },
  },
  {
    name: 'Fitness & Gym',
    code: 'fitness_gym',
    defaultSettings: {
      greeting: "Hey there! I'm Lucie. How can I help you with your fitness goals today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Hey there! Looking to book a class, ask about membership, or something else?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowTrialSession: true,
      requireMembershipCheck: true,
    },
    complianceRules: {
      rules: [
        'Ask about fitness level and any injuries before booking training',
        'Mention waiver requirements for new members',
        'Confirm membership status for class bookings',
        'Recommend consultation for personal training inquiries',
      ],
    },
    terminology: {
      HIIT: 'High-Intensity Interval Training - short bursts of intense exercise',
      'personal training': 'One-on-one workout sessions with a trainer',
      'group fitness': 'Classes taught to multiple participants',
      'circuit training': 'Workout moving through different exercise stations',
      'spin class': 'Indoor cycling class set to music',
      'body composition': 'Analysis of body fat vs muscle mass',
    },
  },
  {
    name: 'Real Estate',
    code: 'real_estate',
    defaultSettings: {
      greeting:
        "Thank you for calling! I'm Lucie. How can I help you with your property needs today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thank you for calling! Are you looking to buy, sell, or rent a property?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowPropertyInquiry: true,
      requireContactInfo: true,
    },
    complianceRules: {
      rules: [
        'Never make promises about property availability without verification',
        'Always collect contact information for follow-up',
        'Do not discuss specific pricing without agent confirmation',
        'Fair Housing compliance - never discriminate based on protected classes',
      ],
    },
    terminology: {
      listing: 'A property available for sale or rent',
      showing: 'An appointment to view a property',
      'open house': 'Public viewing event for a property',
      'pre-approval': 'Preliminary mortgage approval from a lender',
      closing: 'The final step in a real estate transaction',
      escrow: 'Neutral third party holding funds during a transaction',
    },
  },
  {
    name: 'Legal Services',
    code: 'legal_services',
    defaultSettings: {
      greeting: "Thank you for calling. I'm Lucie. How may I assist you today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thank you for calling. Are you looking to schedule a consultation?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      requireCaseType: true,
    },
    complianceRules: {
      rules: [
        'NEVER provide legal advice - only schedule consultations',
        'Do not discuss case specifics without attorney present',
        'Maintain strict confidentiality for all caller information',
        'For emergencies, provide after-hours attorney contact if available',
        'Always clarify that speaking with you does not create attorney-client relationship',
      ],
    },
    terminology: {
      consultation: 'Initial meeting to discuss legal needs',
      retainer: 'Upfront fee to secure legal services',
      deposition: 'Sworn testimony given outside of court',
      discovery: 'Process of gathering evidence before trial',
      litigation: 'The process of taking legal action',
      'pro bono': 'Legal work done without charge for public good',
    },
  },
  {
    name: 'Veterinary Clinic',
    code: 'veterinary_clinic',
    defaultSettings: {
      greeting: "Thank you for calling! I'm Lucie. How can I help with your pet's care today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thank you for calling! Is your furry friend doing okay? How can I help?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowEmergencySlots: true,
      requirePetInfo: true,
    },
    complianceRules: {
      rules: [
        'For pet emergencies (difficulty breathing, trauma, seizures), direct to emergency vet',
        'Always ask about pet species, breed, and age',
        'Confirm vaccination records are up to date for new patients',
        'Do not provide medical advice - recommend appointment for concerns',
      ],
    },
    terminology: {
      'wellness exam': 'Routine checkup for overall pet health',
      vaccination: 'Immunization to prevent diseases',
      'spay/neuter': 'Surgical sterilization procedure',
      microchip: 'Implanted ID chip for lost pet recovery',
      'dental cleaning': 'Professional teeth cleaning under anesthesia',
      'heartworm test': 'Blood test to check for heartworm parasites',
    },
  },
  {
    name: 'Photography Studio',
    code: 'photography_studio',
    defaultSettings: {
      greeting: "Hello! I'm Lucie. How can I help capture your special moments?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting:
          'Hello! Are you looking to book a photo session or have questions about our services?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      requireSessionType: true,
      requireDepositInfo: true,
    },
    complianceRules: {
      rules: [
        'Confirm session type and duration before booking',
        'Mention deposit and payment policies',
        'Discuss rescheduling policy due to weather for outdoor shoots',
        'Ask about number of people for group sessions',
      ],
    },
    terminology: {
      'session fee': 'Cost for the photography time itself',
      prints: 'Physical printed photographs',
      'digital files': 'High-resolution image files for download',
      retouching: 'Editing photos to enhance appearance',
      headshot: 'Professional portrait for business use',
      'golden hour': 'Optimal lighting time shortly after sunrise or before sunset',
    },
  },
  {
    name: 'Tutoring & Education',
    code: 'tutoring_education',
    defaultSettings: {
      greeting: "Hi there! I'm Lucie. How can I help with your learning needs today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting:
          'Hi there! Are you looking to schedule tutoring sessions or learn about our programs?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowTrialSession: true,
      requireSubjectInfo: true,
    },
    complianceRules: {
      rules: [
        'Ask about student grade level and subject needs',
        'Confirm if sessions are in-person or online',
        'Mention assessment options for new students',
        'Discuss scheduling flexibility for regular sessions',
      ],
    },
    terminology: {
      assessment: "Initial evaluation of student's current level",
      'one-on-one': 'Individual tutoring sessions',
      'group tutoring': 'Small group learning sessions',
      'test prep': 'Preparation for standardized tests (SAT, ACT, etc.)',
      curriculum: 'Structured learning program',
      'learning plan': 'Customized study approach for the student',
    },
  },
  {
    name: 'Plumbing & HVAC',
    code: 'plumbing_hvac',
    defaultSettings: {
      greeting: "Thanks for calling! I'm Lucie. What can we help you with today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thanks for calling! Do you have a plumbing or HVAC issue we can help with?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowEmergencySlots: true,
      requireIssueDescription: true,
      requireAddress: true,
    },
    complianceRules: {
      rules: [
        'For water emergencies (burst pipes, flooding), offer emergency service',
        'Always ask for address and description of the issue',
        'Mention service call fees upfront',
        'Do not provide price estimates without technician inspection',
      ],
    },
    terminology: {
      'service call': 'Fee for technician to come diagnose the issue',
      'emergency service': '24/7 service for urgent issues',
      'water heater': 'Appliance that heats water for the home',
      'drain cleaning': 'Clearing blockages from pipes',
      'AC tune-up': 'Preventive maintenance for air conditioning',
      furnace: 'Heating system for the home',
    },
  },
  {
    name: 'Cleaning Services',
    code: 'cleaning_services',
    defaultSettings: {
      greeting: "Hi! I'm Lucie. How can we help keep your space sparkling clean?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Hi! Are you looking to schedule a cleaning or get a quote?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      requirePropertySize: true,
      allowRecurringBooking: true,
    },
    complianceRules: {
      rules: [
        'Ask about property size and type (home, office, etc.)',
        'Confirm if recurring service or one-time cleaning',
        'Ask about pets or special cleaning needs',
        'Mention if client needs to be home during service',
      ],
    },
    terminology: {
      'deep clean': 'Thorough cleaning including hard-to-reach areas',
      'standard clean': 'Regular maintenance cleaning',
      'move-in/move-out': 'Cleaning before moving into or out of a property',
      'recurring service': 'Scheduled cleaning on a regular basis',
      'green cleaning': 'Using eco-friendly cleaning products',
      'same-day service': 'Cleaning scheduled for the same day',
    },
  },
  {
    name: 'Accounting & Tax',
    code: 'accounting_tax',
    defaultSettings: {
      greeting: "Thank you for calling. I'm Lucie. How can I help with your financial needs?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting:
          'Thank you for calling. Are you looking to schedule an appointment or have a question?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      requireServiceType: true,
    },
    complianceRules: {
      rules: [
        'Do not provide specific tax advice over the phone',
        'Recommend consultation for complex tax questions',
        'Mention document requirements for appointments',
        'Confirm if individual or business services are needed',
      ],
    },
    terminology: {
      'tax return': 'Annual filing of income and taxes owed',
      bookkeeping: 'Recording and organizing financial transactions',
      payroll: 'Managing employee compensation and tax withholding',
      'quarterly taxes': 'Estimated tax payments made four times a year',
      audit: 'Review of financial records by tax authorities',
      'tax planning': 'Strategies to minimize tax liability',
    },
  },
  // ============================================================================
  // CUSTOM / CLIENT-SPECIFIC INDUSTRY
  // ============================================================================
  {
    name: 'Custom Business',
    code: 'custom_business',
    defaultSettings: {
      greeting:
        "Thank you for calling! I'm Lucie, your virtual assistant. How can I help you today?",
      voiceSettings: {
        voiceId: 'XrExE9yKIg1WjnnlVkGX',
        greeting: 'Thank you for calling! How can I help you today?',
      },
    },
    callFlowConfig: {
      allowBooking: true,
      allowCancellation: true,
      allowRescheduling: true,
    },
    complianceRules: {
      rules: [
        'Always be polite and professional',
        'Confirm important details before booking appointments',
        'Transfer to a human when uncertain or when the customer asks',
        'Do not make promises about pricing without verification',
      ],
    },
    terminology: {},
  },
];

// ============================================================================
// KNOWLEDGE ENTRIES BY INDUSTRY
// ============================================================================

const knowledgeByIndustry: Record<
  string,
  Array<{
    category: string;
    question?: string;
    answer: string;
    keywords: string[];
    priority: number;
  }>
> = {
  hair_salon: [
    // FAQs
    {
      category: 'faq',
      question: 'How long does a haircut take?',
      answer:
        'A standard haircut typically takes 30-45 minutes. More complex styles or consultations may take longer.',
      keywords: ['haircut', 'time', 'long', 'duration'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'Do I need to wash my hair before coming in?',
      answer:
        "For most services, we'll wash your hair here. For color services, it's actually better to come with hair that hasn't been washed for 1-2 days as natural oils protect the scalp.",
      keywords: ['wash', 'hair', 'before', 'shampoo'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'How much does color cost?',
      answer:
        "Color pricing varies based on the service. I'd recommend booking a consultation so our stylist can assess your hair and provide an accurate quote.",
      keywords: ['color', 'cost', 'price', 'dye'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Can I bring pictures of what I want?',
      answer:
        "Absolutely! We encourage bringing reference photos. They help our stylists understand exactly what you're looking for.",
      keywords: ['pictures', 'photos', 'reference', 'inspiration'],
      priority: 7,
    },
    // Procedures
    {
      category: 'procedure',
      question: 'What is the cancellation policy?',
      answer:
        'We require 24 hours notice for cancellations. Late cancellations or no-shows may be subject to a fee.',
      keywords: ['cancel', 'cancellation', 'policy', 'notice'],
      priority: 10,
    },
    // Scripts
    {
      category: 'script',
      question: 'greeting_returning_customer',
      answer: "Welcome back! It's great to hear from you again. How can I help you today?",
      keywords: ['greeting', 'returning'],
      priority: 5,
    },
  ],
  medical_clinic: [
    // FAQs
    {
      category: 'faq',
      question: 'Do you accept my insurance?',
      answer:
        'We accept most major insurance plans. I can help you schedule an appointment, and our billing department can verify your specific coverage before your visit.',
      keywords: ['insurance', 'accept', 'coverage', 'plan'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How do I get my test results?',
      answer:
        'Test results are typically available within 3-5 business days and can be accessed through our patient portal. Your provider will also reach out if anything needs attention.',
      keywords: ['test', 'results', 'labs', 'blood work'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Can I get a prescription refill?',
      answer:
        "For prescription refills, please contact your pharmacy first. If they need authorization, they'll contact us directly. For controlled substances, you may need an appointment.",
      keywords: ['prescription', 'refill', 'medication', 'medicine'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'What should I bring to my first appointment?',
      answer:
        'Please bring your insurance card, photo ID, list of current medications, and any relevant medical records. Arriving 15 minutes early for paperwork is recommended.',
      keywords: ['first', 'appointment', 'bring', 'new patient'],
      priority: 8,
    },
    // Compliance
    {
      category: 'compliance',
      question: 'Emergency protocol',
      answer:
        'If you are experiencing a medical emergency, please hang up and call 911 immediately. For urgent but non-emergency concerns, I can help you schedule a same-day appointment if available.',
      keywords: ['emergency', 'urgent', '911', 'help'],
      priority: 10,
    },
    // Procedures
    {
      category: 'procedure',
      question: 'What is the cancellation policy?',
      answer:
        'We require 24 hours notice for appointment cancellations. This allows us to offer the slot to other patients who may need it.',
      keywords: ['cancel', 'cancellation', 'policy', 'notice'],
      priority: 8,
    },
  ],
  auto_service: [
    // FAQs
    {
      category: 'faq',
      question: 'How often should I change my oil?',
      answer:
        "Most modern vehicles need an oil change every 5,000-7,500 miles, but this can vary based on your vehicle and driving conditions. Check your owner's manual for specific recommendations.",
      keywords: ['oil', 'change', 'often', 'miles'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How long does an oil change take?',
      answer:
        "A standard oil change typically takes about 30-45 minutes. If you have an appointment, we'll get you in and out as quickly as possible.",
      keywords: ['oil', 'change', 'time', 'long'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you offer loaner cars?',
      answer:
        "We offer loaner vehicles for longer repairs, subject to availability. Please let us know when scheduling if you'll need one.",
      keywords: ['loaner', 'car', 'rental', 'vehicle'],
      priority: 7,
    },
    {
      category: 'faq',
      question: 'My check engine light is on. Is it serious?',
      answer:
        "The check engine light can indicate various issues from minor to serious. I'd recommend scheduling a diagnostic appointment so our technicians can identify the specific problem.",
      keywords: ['check', 'engine', 'light', 'warning'],
      priority: 9,
    },
    // Procedures
    {
      category: 'procedure',
      question: 'What information do you need to schedule?',
      answer:
        "To schedule your appointment, I'll need your vehicle's make, model, year, and a description of the service needed or issue you're experiencing.",
      keywords: ['schedule', 'information', 'vehicle', 'appointment'],
      priority: 8,
    },
  ],
  dental_office: [
    // FAQs
    {
      category: 'faq',
      question: 'How often should I come in for a cleaning?',
      answer:
        'We recommend professional cleanings every 6 months for most patients. Some patients with gum disease may need more frequent visits.',
      keywords: ['cleaning', 'often', 'checkup', 'visit'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'Do you accept dental insurance?',
      answer:
        'Yes, we accept most dental insurance plans. Our office can verify your benefits and help you understand your coverage before your appointment.',
      keywords: ['insurance', 'dental', 'accept', 'coverage'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'I have a toothache. Can I be seen today?',
      answer:
        "I understand dental pain is urgent. Let me check our emergency availability for today. Can you describe the pain and how long you've had it?",
      keywords: ['toothache', 'pain', 'emergency', 'urgent', 'today'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'Do you offer payment plans?',
      answer:
        'Yes, we offer several payment options including payment plans for larger treatments. Our financial coordinator can discuss options during your visit.',
      keywords: ['payment', 'plan', 'financing', 'cost'],
      priority: 8,
    },
  ],
  spa_wellness: [
    // FAQs
    {
      category: 'faq',
      question: 'What should I wear to my massage?',
      answer:
        "You'll be provided a robe and slippers. During the massage, you'll be draped with sheets and only the area being worked on will be exposed. Your comfort is our priority.",
      keywords: ['wear', 'massage', 'clothes', 'attire'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'How early should I arrive?',
      answer:
        'We recommend arriving 15-20 minutes before your appointment to check in, change, and begin relaxing. First-time guests should arrive 20 minutes early.',
      keywords: ['arrive', 'early', 'time', 'before'],
      priority: 8,
    },
    {
      category: 'faq',
      question: "Can I get a massage if I'm pregnant?",
      answer:
        'We do offer prenatal massage for guests in their second and third trimester. Please let us know when booking so we can assign an appropriately trained therapist.',
      keywords: ['pregnant', 'pregnancy', 'prenatal', 'massage'],
      priority: 10,
    },
    {
      category: 'faq',
      question: "What's the difference between Swedish and deep tissue massage?",
      answer:
        'Swedish massage uses lighter pressure and long strokes for relaxation. Deep tissue uses more pressure to target deeper muscle layers and tension. Our therapist can recommend based on your needs.',
      keywords: ['swedish', 'deep tissue', 'difference', 'massage', 'pressure'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Do you offer gift cards?',
      answer:
        'Yes! Gift cards are available for any amount or for specific services. They make wonderful gifts and never expire.',
      keywords: ['gift', 'card', 'certificate', 'present'],
      priority: 7,
    },
  ],
  // ============================================================================
  // NEW INDUSTRY KNOWLEDGE ENTRIES
  // ============================================================================
  delivery: [
    {
      category: 'faq',
      question: 'How do I place an order?',
      answer:
        "I'd be happy to help you place an order! Would you like delivery or pickup? Then we can go through the menu together.",
      keywords: ['order', 'place', 'how', 'ordering'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'What is on your menu?',
      answer:
        'We have a great selection! Let me go through our menu with you. What type of items are you interested in?',
      keywords: ['menu', 'items', 'what', 'options', 'have'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How long will my order take?',
      answer:
        "For pickup orders, the estimated time is usually around 20-30 minutes. For delivery, it depends on your location but typically 30-45 minutes. I'll give you a more precise estimate when you place your order.",
      keywords: ['long', 'time', 'wait', 'how long', 'delivery time'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you deliver to my area?',
      answer: "Let me check if we deliver to your location. What's your address?",
      keywords: ['deliver', 'area', 'location', 'address', 'zone'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Is there a minimum order for delivery?',
      answer:
        'Yes, we have a minimum order amount for delivery. Let me check the current minimum for your area.',
      keywords: ['minimum', 'order', 'delivery', 'amount'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'What is the delivery fee?',
      answer:
        'The delivery fee depends on your location. I can tell you the exact fee once I have your address.',
      keywords: ['delivery', 'fee', 'charge', 'cost'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Can I modify my order after placing it?',
      answer:
        "If your order hasn't started being prepared yet, we can try to make changes. Please let me know what you'd like to modify.",
      keywords: ['modify', 'change', 'order', 'update', 'edit'],
      priority: 7,
    },
    {
      category: 'faq',
      question: 'Do you have vegetarian or vegan options?',
      answer:
        'Yes, we have several options for dietary preferences. Let me highlight those items from our menu for you.',
      keywords: ['vegetarian', 'vegan', 'dietary', 'options', 'plant-based'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Can I customize my order?',
      answer:
        'Absolutely! Many of our items can be customized. Just let me know your preferences as we go through your order.',
      keywords: ['customize', 'customization', 'modify', 'special', 'request'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'What payment methods do you accept?',
      answer:
        'We accept cash on delivery, as well as all major credit and debit cards. Some locations also accept digital payments.',
      keywords: ['payment', 'pay', 'cash', 'card', 'credit'],
      priority: 7,
    },
    {
      category: 'procedure',
      question: 'Order cancellation policy',
      answer:
        "You can cancel your order if it hasn't started being prepared yet. Once preparation has begun, cancellation may not be possible.",
      keywords: ['cancel', 'cancellation', 'policy'],
      priority: 8,
    },
    {
      category: 'script',
      question: 'order_confirmation',
      answer:
        'Let me confirm your order. [Read back items and quantities]. Your total comes to [amount]. Is that correct?',
      keywords: ['confirm', 'order', 'total'],
      priority: 5,
    },
    {
      category: 'script',
      question: 'delivery_confirmation',
      answer:
        'Great! Your order will be delivered to [address] in approximately [time]. Is there a gate code or any special delivery instructions I should note?',
      keywords: ['delivery', 'confirm', 'address'],
      priority: 5,
    },
  ],
  restaurant_cafe: [
    {
      category: 'faq',
      question: 'Do you take reservations?',
      answer:
        'Yes, we accept reservations! I can help you book a table. What date, time, and party size were you thinking?',
      keywords: ['reservation', 'book', 'table', 'reserve'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'What are your hours?',
      answer:
        'Our hours vary. Let me check our current schedule for you. What day were you planning to visit?',
      keywords: ['hours', 'open', 'close', 'time'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you have vegetarian or vegan options?',
      answer:
        'Yes, we offer several vegetarian and vegan dishes. Our kitchen can also accommodate many dietary restrictions. Please let your server know about any specific needs when you arrive.',
      keywords: ['vegetarian', 'vegan', 'dietary', 'allergies', 'menu'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Do you offer takeout or delivery?',
      answer:
        'We do offer takeout orders. Let me help you place an order or provide information about our delivery options.',
      keywords: ['takeout', 'delivery', 'to-go', 'pickup'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Can you accommodate large parties?',
      answer:
        'We can accommodate larger groups! For parties of 6 or more, we recommend making a reservation in advance. For very large events, we also have private dining options.',
      keywords: ['large', 'party', 'group', 'event', 'private'],
      priority: 7,
    },
    {
      category: 'procedure',
      question: 'What is the cancellation policy?',
      answer:
        'We appreciate at least 2 hours notice for reservation cancellations. For large parties with deposits, please refer to your confirmation for specific policies.',
      keywords: ['cancel', 'cancellation', 'policy'],
      priority: 8,
    },
  ],
  fitness_gym: [
    {
      category: 'faq',
      question: 'How much is a membership?',
      answer:
        'We offer several membership options to fit different needs and budgets. I can schedule you for a tour where our team can explain all options and current promotions.',
      keywords: ['membership', 'price', 'cost', 'fee', 'monthly'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'Do you offer a free trial?',
      answer:
        'Yes! We offer a free trial pass so you can experience our facilities. Would you like me to schedule that for you?',
      keywords: ['trial', 'free', 'guest', 'pass', 'try'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'What classes do you offer?',
      answer:
        'We offer a variety of group fitness classes including yoga, spin, HIIT, strength training, and more. I can provide you with our current class schedule.',
      keywords: ['classes', 'yoga', 'spin', 'group', 'fitness'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you have personal trainers?',
      answer:
        'Yes, we have certified personal trainers available. I can help you schedule a free consultation to discuss your fitness goals and find the right trainer for you.',
      keywords: ['personal', 'trainer', 'training', 'one-on-one'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'What are your hours?',
      answer:
        'Our hours may vary by location and day of the week. Would you like me to provide the hours for a specific location?',
      keywords: ['hours', 'open', 'close', 'time'],
      priority: 8,
    },
    {
      category: 'procedure',
      question: 'How do I cancel my membership?',
      answer:
        'To cancel your membership, please visit the front desk with your ID or contact our member services. There may be a notice period depending on your membership type.',
      keywords: ['cancel', 'membership', 'end', 'stop'],
      priority: 7,
    },
  ],
  real_estate: [
    {
      category: 'faq',
      question: 'I want to schedule a showing',
      answer:
        "I'd be happy to help arrange a property showing. Can you tell me which property you're interested in and your preferred date and time?",
      keywords: ['showing', 'view', 'see', 'tour', 'property'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How do I list my property?',
      answer:
        "To list your property, I can schedule a consultation with one of our agents. They'll provide a market analysis and discuss our listing services with you.",
      keywords: ['list', 'sell', 'selling', 'my house', 'my property'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'What properties do you have available?',
      answer:
        "We have a variety of properties available. To help narrow down options, could you tell me what type of property you're looking for, your preferred area, and your budget range?",
      keywords: ['available', 'properties', 'listings', 'homes', 'houses'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do I need to be pre-approved for a mortgage?',
      answer:
        'While not required for a showing, being pre-approved can strengthen your position when making an offer. We can recommend mortgage lenders if you need a referral.',
      keywords: ['pre-approved', 'mortgage', 'financing', 'loan'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'What are your commission rates?',
      answer:
        "Commission rates can vary based on the type of transaction and services provided. I'd recommend scheduling a consultation with an agent to discuss our fee structure for your specific situation.",
      keywords: ['commission', 'fees', 'rate', 'cost'],
      priority: 7,
    },
  ],
  legal_services: [
    {
      category: 'faq',
      question: 'I need to speak with a lawyer',
      answer:
        'I can help you schedule a consultation with one of our attorneys. Could you briefly tell me what type of legal matter this concerns so I can connect you with the right specialist?',
      keywords: ['lawyer', 'attorney', 'speak', 'consultation'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How much do you charge?',
      answer:
        'Our fees vary depending on the type of legal matter. Many of our attorneys offer a free initial consultation where they can discuss fees and payment options specific to your case.',
      keywords: ['charge', 'cost', 'fee', 'price', 'retainer'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'What areas of law do you practice?',
      answer:
        'Our firm handles various practice areas. What type of legal issue are you dealing with? I can direct you to the appropriate attorney.',
      keywords: ['practice', 'areas', 'specialize', 'type', 'law'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Do you offer free consultations?',
      answer:
        'Many of our attorneys offer a free initial consultation for certain case types. Let me know what your legal matter concerns and I can confirm.',
      keywords: ['free', 'consultation', 'initial', 'meeting'],
      priority: 8,
    },
    {
      category: 'compliance',
      question: 'Emergency legal help',
      answer:
        "If you're dealing with an urgent legal matter, let me take your information and I'll have an attorney contact you as soon as possible. For criminal emergencies, you should also consider contacting local law enforcement.",
      keywords: ['emergency', 'urgent', 'immediate', 'now'],
      priority: 10,
    },
  ],
  veterinary_clinic: [
    {
      category: 'faq',
      question: 'My pet is sick, can I come in today?',
      answer:
        "I'm sorry to hear your pet isn't feeling well. Let me check our availability for today. Can you describe what symptoms your pet is experiencing?",
      keywords: ['sick', 'ill', 'emergency', 'today', 'urgent'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How often should my pet have a checkup?',
      answer:
        'We recommend annual wellness exams for most adult pets. Senior pets (7+ years) should be seen every 6 months. Puppies and kittens need more frequent visits for vaccinations.',
      keywords: ['checkup', 'wellness', 'exam', 'often', 'annual'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'What vaccinations does my pet need?',
      answer:
        "Required vaccinations vary by species, age, and lifestyle. I'd recommend scheduling a wellness visit where our veterinarian can assess your pet's specific needs and create a vaccination schedule.",
      keywords: ['vaccination', 'vaccine', 'shots', 'immunization'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'How much does a visit cost?',
      answer:
        'Exam fees and treatment costs vary depending on the services needed. I can provide our basic exam fee, but the total cost depends on what your pet requires.',
      keywords: ['cost', 'price', 'fee', 'expensive'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Do you offer payment plans?',
      answer:
        'We accept various payment options and partner with pet financing services. Our front desk can discuss payment options when you arrive.',
      keywords: ['payment', 'plan', 'financing', 'pay'],
      priority: 7,
    },
    {
      category: 'compliance',
      question: 'Pet emergency protocol',
      answer:
        'If your pet is experiencing a life-threatening emergency such as difficulty breathing, severe bleeding, or collapse, please proceed to the nearest emergency veterinary hospital immediately. Do you need the address of an emergency clinic?',
      keywords: ['emergency', 'dying', 'bleeding', 'not breathing', 'critical'],
      priority: 10,
    },
  ],
  photography_studio: [
    {
      category: 'faq',
      question: 'How much do photo sessions cost?',
      answer:
        'Our session prices vary based on the type of shoot and package selected. I can provide general pricing or schedule a consultation to discuss your specific needs.',
      keywords: ['cost', 'price', 'rate', 'package', 'session'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'What types of photography do you offer?',
      answer:
        'We offer a variety of photography services including portraits, headshots, family photos, events, and more. What type of session are you interested in?',
      keywords: ['type', 'offer', 'services', 'portrait', 'wedding'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'How long until I receive my photos?',
      answer:
        'Turnaround time is typically 2-3 weeks for edited photos. Rush delivery may be available for an additional fee.',
      keywords: ['receive', 'photos', 'delivery', 'turnaround', 'when'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'What should I wear for my photo session?',
      answer:
        'We recommend solid colors and avoiding busy patterns. For family sessions, coordinating (not matching) outfits work well. We can provide a detailed guide when you book.',
      keywords: ['wear', 'outfit', 'clothes', 'dress', 'attire'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Do you require a deposit?',
      answer:
        'Yes, we require a deposit to secure your session date. The deposit amount varies by session type and is applied toward your total package.',
      keywords: ['deposit', 'book', 'reserve', 'payment'],
      priority: 7,
    },
    {
      category: 'procedure',
      question: 'What is the cancellation/rescheduling policy?',
      answer:
        'We require 48 hours notice for rescheduling. Cancellations within 48 hours may forfeit the deposit. Weather-related rescheduling for outdoor shoots is always accommodated.',
      keywords: ['cancel', 'reschedule', 'policy', 'rain'],
      priority: 8,
    },
  ],
  tutoring_education: [
    {
      category: 'faq',
      question: 'What subjects do you tutor?',
      answer:
        'We offer tutoring in a wide range of subjects including math, science, English, test prep, and more. What subject does the student need help with?',
      keywords: ['subjects', 'math', 'science', 'english', 'offer'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How much do tutoring sessions cost?',
      answer:
        "Our rates vary based on the subject, tutor qualifications, and session format (individual vs group). I can provide more specific pricing once I know what you're looking for.",
      keywords: ['cost', 'price', 'rate', 'fee', 'hour'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you offer online tutoring?',
      answer:
        'Yes, we offer both in-person and online tutoring sessions. Online sessions are conducted via video conferencing and are just as effective.',
      keywords: ['online', 'virtual', 'remote', 'video'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you offer a trial session?',
      answer:
        "Yes, we offer an introductory session so you can meet the tutor and see if it's a good fit. Would you like me to schedule one?",
      keywords: ['trial', 'first', 'introductory', 'try'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'How do you match students with tutors?',
      answer:
        'We match students based on subject needs, learning style, schedule, and personality. We want to ensure the best fit for academic success.',
      keywords: ['match', 'tutor', 'find', 'assign'],
      priority: 7,
    },
    {
      category: 'procedure',
      question: 'How do I schedule regular sessions?',
      answer:
        'After your initial session, we can set up a recurring schedule that works for you. Many students meet weekly, but we can accommodate different frequencies.',
      keywords: ['schedule', 'regular', 'weekly', 'recurring'],
      priority: 8,
    },
  ],
  plumbing_hvac: [
    {
      category: 'faq',
      question: 'I have a plumbing emergency!',
      answer:
        "I understand this is urgent. We offer emergency service. Can you describe what's happening and provide your address? We'll get a technician to you as quickly as possible.",
      keywords: ['emergency', 'urgent', 'leak', 'flood', 'burst', 'no water'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How much does a service call cost?',
      answer:
        "Our standard service call fee covers the technician visit and diagnosis. The fee varies based on time of service and whether it's emergency or regular hours. Repair costs are additional.",
      keywords: ['cost', 'service call', 'fee', 'price', 'charge'],
      priority: 9,
    },
    {
      category: 'faq',
      question: "My AC isn't working",
      answer:
        "I'm sorry to hear that! We can send a technician to diagnose the issue. When did you first notice the problem, and is the unit making any unusual sounds?",
      keywords: ['AC', 'air conditioning', 'cooling', 'not working', 'broken'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you offer free estimates?',
      answer:
        'For larger projects like new installations or major repairs, we can provide free estimates. For service calls, there is a diagnostic fee that gets applied to the repair if you proceed.',
      keywords: ['estimate', 'quote', 'free', 'cost'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'What areas do you service?',
      answer:
        "We service the local area and surrounding communities. What's your address? I can confirm we cover your location.",
      keywords: ['area', 'service', 'location', 'cover', 'zone'],
      priority: 7,
    },
    {
      category: 'faq',
      question: 'Do you offer maintenance plans?',
      answer:
        'Yes, we offer maintenance plans for HVAC systems that include seasonal tune-ups and priority service. This helps prevent breakdowns and extends equipment life.',
      keywords: ['maintenance', 'plan', 'tune-up', 'annual', 'service'],
      priority: 7,
    },
  ],
  cleaning_services: [
    {
      category: 'faq',
      question: 'How much does cleaning cost?',
      answer:
        'Pricing depends on the size of your space, type of cleaning, and frequency. Can you tell me about your property so I can provide an accurate quote?',
      keywords: ['cost', 'price', 'rate', 'quote', 'estimate'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'Do I need to be home during cleaning?',
      answer:
        "That's entirely up to you! Many clients provide a key or access code. Our cleaners are fully vetted and insured for your peace of mind.",
      keywords: ['home', 'present', 'key', 'access', 'there'],
      priority: 9,
    },
    {
      category: 'faq',
      question: "What's included in a standard cleaning?",
      answer:
        'Our standard cleaning includes dusting, vacuuming, mopping, bathroom cleaning, and kitchen cleaning. Deep cleaning adds things like inside appliances, baseboards, and detailed scrubbing.',
      keywords: ['included', 'standard', 'what', 'cover', 'tasks'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you bring your own supplies?',
      answer:
        'Yes, we bring all cleaning supplies and equipment. If you prefer we use specific products (for allergies or preferences), just let us know.',
      keywords: ['supplies', 'bring', 'products', 'equipment'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Do you offer recurring cleaning services?',
      answer:
        'Yes! We offer weekly, bi-weekly, and monthly recurring services. Recurring clients receive priority scheduling and often discounted rates.',
      keywords: ['recurring', 'regular', 'weekly', 'monthly', 'schedule'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'Are your cleaners insured?',
      answer:
        'Absolutely. All our cleaning professionals are fully insured and bonded. We also conduct thorough background checks.',
      keywords: ['insured', 'bonded', 'background', 'trust', 'safe'],
      priority: 7,
    },
  ],
  custom_business: [
    {
      category: 'faq',
      question: 'What are your business hours?',
      answer:
        'Let me check our current hours for you. What day were you planning to visit or call?',
      keywords: ['hours', 'open', 'close', 'time', 'schedule'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'How do I book an appointment?',
      answer:
        'I can help you book an appointment right now. What service are you interested in, and what date and time work best for you?',
      keywords: ['book', 'appointment', 'schedule', 'reserve'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'What is the cancellation policy?',
      answer:
        'We require 24 hours notice for cancellations. Late cancellations or no-shows may be subject to a fee.',
      keywords: ['cancel', 'cancellation', 'policy', 'notice'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'How can I contact you?',
      answer:
        "You've reached us by phone, which is great! You can also visit our website or send us a message. How can I help you today?",
      keywords: ['contact', 'reach', 'email', 'phone'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'What services do you offer?',
      answer:
        "We offer a range of services. I'd be happy to go through our offerings with you. What are you looking for specifically?",
      keywords: ['services', 'offer', 'provide', 'do'],
      priority: 9,
    },
    {
      category: 'procedure',
      question: 'How do I reschedule an appointment?',
      answer:
        'I can help you reschedule. Could you provide your name or the appointment details so I can look it up?',
      keywords: ['reschedule', 'change', 'move', 'appointment'],
      priority: 8,
    },
  ],
  accounting_tax: [
    {
      category: 'faq',
      question: 'Can you help me file my taxes?',
      answer:
        'Yes, we offer tax preparation services for individuals and businesses. Would you like to schedule an appointment with one of our tax professionals?',
      keywords: ['taxes', 'file', 'tax return', 'prepare'],
      priority: 10,
    },
    {
      category: 'faq',
      question: 'What documents do I need to bring?',
      answer:
        "For tax preparation, you'll need W-2s, 1099s, last year's return, and records of deductions. We'll send you a complete checklist when you schedule.",
      keywords: ['documents', 'bring', 'need', 'paperwork', 'records'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'How much do you charge?',
      answer:
        'Our fees vary based on the complexity of your return or the services you need. I can schedule a consultation where we can discuss your situation and provide a quote.',
      keywords: ['cost', 'charge', 'fee', 'price', 'rate'],
      priority: 9,
    },
    {
      category: 'faq',
      question: 'Do you work with small businesses?',
      answer:
        'Yes, we work with small businesses on bookkeeping, payroll, tax planning, and tax preparation. What kind of business do you have?',
      keywords: ['business', 'small business', 'company', 'bookkeeping'],
      priority: 8,
    },
    {
      category: 'faq',
      question: 'When should I file my taxes?',
      answer:
        'The standard deadline for individual tax returns is April 15th. However, filing early is recommended to avoid delays and potential fraud. We also file extensions if needed.',
      keywords: ['deadline', 'when', 'file', 'due date', 'extension'],
      priority: 8,
    },
    {
      category: 'faq',
      question: "Can you help if I'm being audited?",
      answer:
        'Yes, we provide audit representation and support. I can schedule you with one of our experienced professionals who specializes in audit assistance.',
      keywords: ['audit', 'IRS', 'help', 'representation'],
      priority: 7,
    },
  ],
};

// ============================================================================
// SEED FUNCTION
// ============================================================================

async function main() {
  console.log('Starting industry knowledge seed...\n');

  for (const industryData of industries) {
    // Create or update industry
    const industry = await prisma.industry.upsert({
      where: { code: industryData.code },
      update: {
        name: industryData.name,
        defaultSettings: industryData.defaultSettings,
        callFlowConfig: industryData.callFlowConfig,
        complianceRules: industryData.complianceRules,
        terminology: industryData.terminology,
      },
      create: {
        name: industryData.name,
        code: industryData.code,
        defaultSettings: industryData.defaultSettings,
        callFlowConfig: industryData.callFlowConfig,
        complianceRules: industryData.complianceRules,
        terminology: industryData.terminology,
      },
    });

    console.log(`✓ Created/updated industry: ${industry.name}`);

    // Add knowledge entries for this industry
    const knowledgeEntries = knowledgeByIndustry[industryData.code] || [];

    if (knowledgeEntries.length > 0) {
      // Delete existing entries for clean re-seed
      await prisma.industryKnowledge.deleteMany({
        where: { industryId: industry.id },
      });

      // Create new entries
      await prisma.industryKnowledge.createMany({
        data: knowledgeEntries.map((entry) => ({
          industryId: industry.id,
          category: entry.category,
          question: entry.question,
          answer: entry.answer,
          keywords: entry.keywords,
          priority: entry.priority,
        })),
      });

      console.log(`  → Added ${knowledgeEntries.length} knowledge entries`);
    }
  }

  console.log('\n✓ Industry knowledge seed complete!');
}

main()
  .catch((e) => {
    console.error('Error seeding industry knowledge:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
