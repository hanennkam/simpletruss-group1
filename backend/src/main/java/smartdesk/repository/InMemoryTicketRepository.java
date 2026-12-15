package smartdesk.repository;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import smartdesk.model.Ticket;

public final class InMemoryTicketRepository implements TicketRepository {
    private static final Comparator<Ticket> NEWEST_FIRST =
            Comparator.comparing(Ticket::createdAt).thenComparing(Ticket::id).reversed();

    private final Map<String, Ticket> tickets = new ConcurrentHashMap<>();
    private final AtomicInteger counter = new AtomicInteger(1000);

    @Override
    public List<Ticket> findAll() {
        return tickets.values().stream().sorted(NEWEST_FIRST).toList();
    }

    @Override
    public Optional<Ticket> findById(String id) {
        return Optional.ofNullable(tickets.get(id));
    }

    @Override
    public String nextId() {
        return "T-" + counter.incrementAndGet();
    }

    @Override
    public Ticket save(Ticket ticket) {
        tickets.put(ticket.id(), ticket);
        return ticket;
    }
}
