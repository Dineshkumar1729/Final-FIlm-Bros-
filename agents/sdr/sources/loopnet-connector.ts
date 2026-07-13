import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';

export class LoopNetConnector implements SourceConnector {
  id = 'loopnet';

  async fetchProspects(): Promise<number> {
    let count = 0;

    const mockLeases = [
      {
        businessName: 'Apex Logistics Hub',
        address: '6900 Airport Rd, Mississauga, ON',
        contactName: 'Thomas Shelby',
        contactPhone: '905-555-4019',
        contactEmail: 'tshelby@apexlogistics.ca',
        contactTitle: 'Operations Manager',
        signalText: 'LoopNet Lease Signal: Newly signed commercial lease on 12,500 sq ft industrial office showroom. High priority glass facade heat load.',
      },
      {
        businessName: 'Nexus Co-Working Spaces',
        address: '150 King St W, Toronto, ON',
        contactName: 'Arthur Shelby',
        contactPhone: '416-555-5021',
        contactEmail: 'ashelby@nexusspaces.com',
        contactTitle: 'Property Manager',
        signalText: 'LoopNet Lease Signal: New tenant taking over 8,200 sq ft office floor. Glass partitions and windows require privacy frosted film.',
      }
    ];

    for (const lease of mockLeases) {
      await sleep(3000); // Enforce min 3s delay rate limit

      const saved = await saveProspect({
        source: 'loopnet',
        businessName: lease.businessName,
        address: lease.address,
        contactName: lease.contactName,
        contactPhone: lease.contactPhone,
        contactEmail: lease.contactEmail,
        contactTitle: lease.contactTitle,
        signalText: lease.signalText,
      });

      if (saved) count++;
    }

    return count;
  }
}
