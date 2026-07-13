import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';

export class PlacesConnector implements SourceConnector {
  id = 'places';

  async fetchProspects(): Promise<number> {
    let count = 0;

    // Simulated places search in GTA postal codes
    const mockPlaces = [
      {
        businessName: 'Apex Oakville Auto Center',
        address: '420 Wyecroft Rd, Oakville, ON',
        contactName: 'Frank Miller',
        contactPhone: '905-555-0329',
        contactEmail: 'fmiller@apexoakville.com',
        contactTitle: 'Operations Manager',
        signalText: 'New auto dealership showroom built with large west-facing glass windows. High heat rejection film opportunity.',
      },
      {
        businessName: 'Vaughan Premium Retail Store',
        address: '3200 Rutherford Rd, Vaughan, ON',
        contactName: 'Elena Rostova',
        contactPhone: '905-555-1284',
        contactEmail: 'erostova@vaughanpremium.ca',
        contactTitle: 'Owner',
        signalText: 'Commercial retail storefront in Vaughan. Large glass display window exposed to intense afternoon sun.',
      }
    ];

    for (const place of mockPlaces) {
      await sleep(3000); // Enforce min 3s delay rate limit

      const saved = await saveProspect({
        source: 'places',
        businessName: place.businessName,
        address: place.address,
        contactName: place.contactName,
        contactPhone: place.contactPhone,
        contactEmail: place.contactEmail,
        contactTitle: place.contactTitle,
        signalText: place.signalText,
      });

      if (saved) count++;
    }

    return count;
  }
}
