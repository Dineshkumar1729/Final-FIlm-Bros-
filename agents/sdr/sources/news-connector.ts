import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';

export class NewsConnector implements SourceConnector {
  id = 'news';

  async fetchProspects(): Promise<number> {
    let count = 0;

    const mockNewsArticles = [
      {
        businessName: 'Fresh Farms Organic Market',
        address: '510 Queen St W, Toronto, ON',
        contactName: 'Nadia Petrova',
        contactPhone: '416-555-4421',
        contactEmail: 'nadiap@freshfarmsmarket.ca',
        contactTitle: 'Owner',
        signalText: 'BlogTO news signal: Fresh Farms opening new flag ship store in Queen West. Large display glass front is a prime window film lead.',
      },
      {
        businessName: 'Velo-City Cycles Mississauga',
        address: '120 Lakeshore Rd E, Mississauga, ON',
        contactName: 'James Henderson',
        contactPhone: '905-555-6612',
        contactEmail: 'james@velocitycycles.com',
        contactTitle: 'Owner',
        signalText: 'Mississauga News signal: Retail bike shop expanding to second location in Port Credit. Grand opening scheduled next month.',
      }
    ];

    for (const article of mockNewsArticles) {
      await sleep(3000); // Enforce min 3s delay rate limit

      const saved = await saveProspect({
        source: 'news',
        businessName: article.businessName,
        address: article.address,
        contactName: article.contactName,
        contactPhone: article.contactPhone,
        contactEmail: article.contactEmail,
        contactTitle: article.contactTitle,
        signalText: article.signalText,
      });

      if (saved) count++;
    }

    return count;
  }
}
