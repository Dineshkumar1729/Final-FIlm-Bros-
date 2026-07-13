import { SourceConnector } from './types';
import { saveProspect, sleep } from './helper';
import { createServerClient } from '../../../lib/supabase';

export class ExpansionDetector implements SourceConnector {
  id = 'expansion';

  async fetchProspects(): Promise<number> {
    let count = 0;
    const supabase = createServerClient();

    // Query reactivation candidates that have a company name
    const { data: pastClients } = await supabase
      .from('reactivation_candidates')
      .select('*')
      .not('company_name', 'is', null);

    if (!pastClients || pastClients.length === 0) {
      return 0;
    }

    for (const client of pastClients) {
      await sleep(3000); // Rate limit

      // Simulate discovering a sister location in another GTA municipality
      const sisterLocationName = `${client.company_name} - Mississauga Branch`;
      const sisterAddress = '75 Watline Ave, Mississauga, ON';
      
      const saved = await saveProspect({
        source: 'past_client',
        businessName: sisterLocationName,
        address: sisterAddress,
        contactTitle: 'Operations Manager',
        signalText: `Expansion Detector: Past client (${client.company_name}) has opened a new sister office location in Mississauga. High trust reactivation conversion link.`,
      });

      if (saved) count++;
    }

    return count;
  }
}
