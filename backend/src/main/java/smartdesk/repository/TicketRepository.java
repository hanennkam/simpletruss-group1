package smartdesk.repository;

import java.util.List;
import java.util.Optional;
import smartdesk.model.Ticket;

/**
 * Data access only. In-memory for the MVP; a database version would implement
 * the same interface and the service would not change.
 */
public interface TicketRepository {
    /** Newest first. */
    List<Ticket> findAll();

    Optional<Ticket> findById(String id);

    String nextId();

    Ticket save(Ticket ticket);
}
