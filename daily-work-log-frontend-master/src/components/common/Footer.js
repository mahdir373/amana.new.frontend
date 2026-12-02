import React from 'react';
import { Container } from 'react-bootstrap';

const Footer = () => {
  return (
    <footer className="app-footer py-3 mt-auto">
      <Container className="text-center">
        <p className="mb-0">
          &copy; {new Date().getFullYear()} אמאנה מערכות בע״מ · מערכת דוחות עבודה יומיים
        </p>
      </Container>
    </footer>
  );
};

export default Footer;
