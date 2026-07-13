import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';

export class ApolloConnector implements SourceConnector {
  id = 'apollo';

  async fetchProspects(): Promise<number> {
    let count = 0;

    const mockApolloOrgs = [
      {
        businessName: 'Maple Leaf Warehousing & Logistics',
        address: '1500 Britannia Rd E, Mississauga, ON',
        contactName: 'David Mercer',
        contactPhone: '905-555-7721',
        contactEmail: 'dmercer@mapleleafwarehousing.com',
        contactTitle: 'Facilities Director',
        signalText: 'Apollo signal: Logistics company recently expanded facility footprint and hiring warehouse staff. High solar heat loading issue.',
      },
      {
        businessName: 'Vanguard Office Space Solutions',
        address: '50 Burnhamthorpe Rd W, Mississauga, ON',
        contactName: 'Clarissa Harlowe',
        contactPhone: '905-555-9012',
        contactEmail: 'charlowe@vanguardspaces.ca',
        contactTitle: 'Property Manager',
        signalText: 'Apollo signal: Multi-location co-working operator. Hiring facilities coordinator for Mississauga hub.',
      }
    ];

    for (const org of mockApolloOrgs) {
      await sleep(3000); // Enforce min 3s delay rate limit

      const saved = await saveProspect({
        source: 'apollo',
        businessName: org.businessName,
        address: org.address,
        contactName: org.contactName,
        contactPhone: org.contactPhone,
        contactEmail: org.contactEmail,
        contactTitle: org.contactTitle,
        signalText: org.signalText,
      });

      if (saved) count++;
    }

    return count;
  }
}
