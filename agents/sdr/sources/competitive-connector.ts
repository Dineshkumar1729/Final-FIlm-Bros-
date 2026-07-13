import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';

export class CompetitiveConnector implements SourceConnector {
  id = 'competitive';

  async fetchProspects(): Promise<number> {
    let count = 0;

    const mockCompetitorDissatisfiedReviews = [
      {
        businessName: 'Vaughan Commercial Warehouse (Property Group)',
        address: '9200 Weston Rd, Vaughan, ON',
        contactName: 'Gregory Peck',
        contactPhone: '905-555-5020',
        contactEmail: 'gpeck@vaughanwarehousegroup.ca',
        contactTitle: 'Property Manager',
        signalText: 'Competitor Intelligence: Property group left 2-star review on local competitor page stating: "Film peeled after 6 months and installer refused warranty call." Primary target for XPEL lifetime warranty replacement pitch.',
      },
      {
        businessName: 'Mississauga Fitness Center',
        address: '600 Queensway W, Mississauga, ON',
        contactName: 'Jane Fonda',
        contactPhone: '905-555-9081',
        contactEmail: 'jfonda@mississaugafitness.com',
        contactTitle: 'General Manager',
        signalText: 'Competitor Intelligence: Gym owner complained in reviews that: "Frosted privacy film was full of bubbles and looks unprofessional." Replacement Frosted film lead.',
      }
    ];

    for (const review of mockCompetitorDissatisfiedReviews) {
      await sleep(3000); // Enforce min 3s delay rate limit

      const saved = await saveProspect({
        source: 'competitive',
        businessName: review.businessName,
        address: review.address,
        contactName: review.contactName,
        contactPhone: review.contactPhone,
        contactEmail: review.contactEmail,
        contactTitle: review.contactTitle,
        signalText: review.signalText,
      });

      if (saved) count++;
    }

    return count;
  }
}
