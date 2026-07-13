export interface SourceConnector {
  id: string;
  fetchProspects(): Promise<number>;
}
