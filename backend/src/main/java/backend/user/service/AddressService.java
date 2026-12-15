package backend.user.service;

import backend.common.exception.InvalidFieldException;
import backend.user.dto.request.AddressRequest;
import backend.user.dto.response.AddressResponse;
import backend.user.repository.AddressRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AddressService {
    private final AddressRepository addresses;

    public List<AddressResponse> list(long owner) {
        return addresses.list(owner);
    }

    private AddressRequest normalize(AddressRequest input) {
        String country = input.countryCode().toUpperCase(Locale.ROOT);
        if (!Locale.getISOCountries(Locale.IsoCountryCode.PART1_ALPHA2).contains(country)) {
            throw new InvalidFieldException("countryCode", "Enter a valid two-letter country code.");
        }
        String postal = input.postalCode().strip();
        if (country.equals("MY") && !postal.matches("[0-9]{5}")) {
            throw new InvalidFieldException("postalCode", "Enter a five-digit Malaysian postcode.");
        }
        return new AddressRequest(input.label().strip(), input.recipientName().strip(), ContactDetails.phone(input.phone()),
                input.line1().strip(), ContactDetails.optional(input.line2()), input.city().strip(),
                input.stateRegion().strip(), postal, country, input.updatedAt());
    }

    @Transactional
    public AddressResponse create(long owner, AddressRequest input) {
        long id = addresses.create(owner, normalize(input));
        return addresses.get(owner, id);
    }

    @Transactional
    public AddressResponse update(long owner, long id, AddressRequest input) {
        if (input.updatedAt() == null) throw new InvalidFieldException("updatedAt", "Reload the address before editing.");
        if (addresses.update(owner, id, normalize(input)) == 0) throw conflict(owner, id);
        return addresses.get(owner, id);
    }

    @Transactional
    public void delete(long owner, long id, LocalDateTime updatedAt) {
        if (addresses.delete(owner, id, updatedAt) == 0) throw conflict(owner, id);
    }

    private ResponseStatusException conflict(long owner, long id) {
        return new ResponseStatusException(addresses.get(owner, id) == null ? HttpStatus.NOT_FOUND : HttpStatus.CONFLICT);
    }
}
