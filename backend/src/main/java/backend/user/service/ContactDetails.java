package backend.user.service;

import backend.common.exception.InvalidFieldException;

final class ContactDetails {
    private ContactDetails() {}

    static String optional(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    static String phone(String value) {
        String number = optional(value);
        if (number != null && (!number.matches("[+]?[0-9 ()-]+")
                || !number.replaceAll("[^0-9]", "").matches("[0-9]{7,15}"))) {
            throw new InvalidFieldException("phone", "Enter a phone number with 7 to 15 digits.");
        }
        return number;
    }
}
