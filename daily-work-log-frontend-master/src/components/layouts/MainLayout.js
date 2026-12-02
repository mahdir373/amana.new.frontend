import React from 'react';
import { Container } from 'react-bootstrap';
import { Outlet } from 'react-router-dom';
import Header from '../common/Header';
import Footer from '../common/Footer';

const MainLayout = () => {
  return (
    <div className="d-flex flex-column min-vh-100">
      <a href="#main-content" className="skip-link">
        דלג לתוכן הראשי
      </a>
      <Header />
      <Container as="main" id="main-content" tabIndex={-1} className="flex-grow-1 py-4">
        <Outlet />
      </Container>
      <Footer />
    </div>
  );
};

export default MainLayout;
