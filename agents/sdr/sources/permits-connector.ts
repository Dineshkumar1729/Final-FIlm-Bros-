import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';

export class PermitsConnector implements SourceConnector {
  id = 'permits';

  async fetchProspects(): Promise<number> {
    let count = 0;
    
    // Simulated permit data in GTA (Mississauga, Toronto, Vaughan)
    const mockPermits = [
      {
        businessName: 'Vaughan Logistics Center',
        address: '8800 Keele St, Vaughan, ON',
        contactName: 'Robert Vance',
        contactPhone: '905-555-0192',
        contactEmail: 'rvance@vaughanlogistics.ca',
        contactTitle: 'Facilities Director',
        signalText: 'New commercial warehouse building permit issued. Project value: $1.2M. Needs solar heat reduction film.',
      },
      {
        businessName: 'Mississauga Corporate Plaza',
        address: '2100 Hurontario St, Mississauga, ON',
        contactName: 'Sarah Jenkins',
        contactPhone: '905-555-8831',
        contactEmail: 'sjenkins@mississaugaplaza.com',
        contactTitle: 'Property Manager',
        signalText: 'Renovation permit for glass lobby facade. Project value: $450K. Needs safety and security film.',
      }
    ];

    for (const permit of mockPermits) {
      await sleep(3000); // Enforce min 3s delay rate limit
      
      const saved = await saveProspect({
        source: 'permits',
        businessName: permit.businessName,
        address: permit.address,
        contactName: permit.contactName,
        contactPhone: permit.contactPhone,
        contactEmail: permit.contactEmail,
        contactTitle: permit.contactTitle,
        signalText: permit.signalText,
      });

      if (saved) count++;
    }

    return count;
  }
}
