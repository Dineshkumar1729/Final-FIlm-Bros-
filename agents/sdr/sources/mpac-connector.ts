import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';

export class MpacConnector implements SourceConnector {
  id = 'mpac';

  async fetchProspects(): Promise<number> {
    let count = 0;

    const mockMpacRecords = [
      {
        businessName: 'Brampton Retail Commons',
        address: '50 Peel Centre Dr, Brampton, ON',
        contactName: 'Daniel Craig',
        contactPhone: '905-555-3001',
        contactEmail: 'dcraig@bramptoncommons.ca',
        contactTitle: 'Facilities Director',
        signalText: 'MPAC Property Signal: Newly constructed commercial retail block. High sun exposure glass windows, potential UV damage threat to store stock.',
      },
      {
        businessName: 'Toronto Center Offices',
        address: '250 Yonge St, Toronto, ON',
        contactName: 'James Bond',
        contactPhone: '416-555-0007',
        contactEmail: 'jbond@torontocenteroffices.ca',
        contactTitle: 'Property Manager',
        signalText: 'MPAC Property Signal: Newly completed office tower addition. High-grade architectural UV window film opportunity.',
      }
    ];

    for (const record of mockMpacRecords) {
      await sleep(3000); // Enforce min 3s delay rate limit

      const saved = await saveProspect({
        source: 'mpac',
        businessName: record.businessName,
        address: record.address,
        contactName: record.contactName,
        contactPhone: record.contactPhone,
        contactEmail: record.contactEmail,
        contactTitle: record.contactTitle,
        signalText: record.signalText,
      });

      if (saved) count++;
    }

    return count;
  }
}
